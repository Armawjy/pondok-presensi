<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\PengajuanIzin;
use App\Models\PertemuanPelajaran;
use App\Models\PresensiPertemuan;
use App\Models\Santri;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PertemuanAttendanceService
{
    /**
     * Auto-apply approved santri leave (izin/sakit) and auto-alfa after scan window expires.
     *
     * @return int Number of newly created auto-alfa records
     */
    public static function syncAutoStatus(PertemuanPelajaran $pertemuan): int
    {
        $santriIds = Santri::query()
            ->where('kelas_id', $pertemuan->kelas_id)
            ->where('status_aktif', true)
            ->pluck('id');

        if ($santriIds->isEmpty()) {
            return 0;
        }

        $tanggal = $pertemuan->tanggal->toDateString();
        $existingIds = PresensiPertemuan::query()
            ->where('pertemuan_pelajaran_id', $pertemuan->id)
            ->pluck('santri_id');

        // 1. Auto-sync approved santri leave requests (sakit / izin)
        $approvedIzins = PengajuanIzin::query()
            ->where('pemohon_type', 'santri')
            ->whereIn('santri_id', $santriIds)
            ->where('status', 'disetujui')
            ->whereDate('tanggal_mulai', '<=', $tanggal)
            ->whereDate('tanggal_selesai', '>=', $tanggal)
            ->get();

        $now = now();
        $izinRows = [];
        foreach ($approvedIzins as $izin) {
            if ($existingIds->contains($izin->santri_id)) {
                continue;
            }
            $status = $izin->jenis_izin === 'sakit' ? 'sakit' : 'izin';
            $alasan = trim((string) $izin->alasan);
            $ket = $alasan !== ''
                ? Str::limit("Izin disetujui: {$alasan}", 250)
                : 'Izin disetujui';

            $izinRows[] = [
                'pertemuan_pelajaran_id' => $pertemuan->id,
                'santri_id' => $izin->santri_id,
                'guru_id' => $pertemuan->guru_id,
                'status' => $status,
                'waktu_presensi' => null,
                'metode_presensi' => 'manual',
                'keterangan' => $ket,
                'created_at' => $now,
                'updated_at' => $now,
            ];
            $existingIds->push($izin->santri_id);
        }

        if (! empty($izinRows)) {
            DB::transaction(function () use ($izinRows) {
                PresensiPertemuan::query()->insertOrIgnore($izinRows);
            });
        }

        // 2. Auto-alfa after scan window expires (default 5 minutes)
        $autoAlfaCount = 0;
        if (
            $pertemuan->batas_alfa_at !== null
            && $now->greaterThanOrEqualTo($pertemuan->batas_alfa_at)
            && $pertemuan->auto_alfa_applied_at === null
        ) {
            $autoAlfaCount = DB::transaction(function () use ($pertemuan, $santriIds, $now) {
                $locked = PertemuanPelajaran::query()
                    ->whereKey($pertemuan->id)
                    ->lockForUpdate()
                    ->first();

                if (! $locked || $locked->auto_alfa_applied_at !== null) {
                    return 0;
                }

                $currentExistingIds = PresensiPertemuan::query()
                    ->where('pertemuan_pelajaran_id', $locked->id)
                    ->pluck('santri_id');

                $missingIds = $santriIds->diff($currentExistingIds)->values();
                $batasMenit = (int) ($locked->batas_alfa_menit ?: 5);

                $alfaRows = $missingIds->map(fn ($santriId) => [
                    'pertemuan_pelajaran_id' => $locked->id,
                    'santri_id' => $santriId,
                    'guru_id' => $locked->guru_id,
                    'status' => 'alfa',
                    'waktu_presensi' => null,
                    'metode_presensi' => 'manual',
                    'keterangan' => "Otomatis Alfa (tidak scan QR dalam {$batasMenit} menit)",
                    'created_at' => $now,
                    'updated_at' => $now,
                ])->all();

                if (! empty($alfaRows)) {
                    PresensiPertemuan::query()->insertOrIgnore($alfaRows);
                }

                $locked->forceFill(['auto_alfa_applied_at' => $now])->save();

                if (count($alfaRows) > 0) {
                    ActivityLog::record(
                        'presensi_pertemuan.auto_alfa',
                        'Auto-Alfa '.count($alfaRows)." santri pada pertemuan ke-{$locked->pertemuan_ke} (lewat {$batasMenit} menit).",
                        $locked,
                    );
                }

                return count($alfaRows);
            });

            $pertemuan->refresh();
        }

        return $autoAlfaCount;
    }

    /**
     * @param iterable<int, PertemuanPelajaran> $pertemuans
     */
    public static function syncMany(iterable $pertemuans): void
    {
        $now = now();
        foreach ($pertemuans as $pertemuan) {
            $needsAlfa = $pertemuan->batas_alfa_at !== null
                && $now->greaterThanOrEqualTo($pertemuan->batas_alfa_at)
                && $pertemuan->auto_alfa_applied_at === null;
            $needsIzinSync = $pertemuan->status === 'berlangsung';

            if ($needsAlfa || $needsIzinSync) {
                self::syncAutoStatus($pertemuan);
            }
        }
    }
}
