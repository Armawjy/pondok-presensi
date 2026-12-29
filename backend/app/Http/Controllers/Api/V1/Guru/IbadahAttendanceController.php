<?php

namespace App\Http\Controllers\Api\V1\Guru;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\JadwalIbadah;
use App\Models\Kelas;
use App\Models\PengaturanSistem;
use App\Models\PresensiIbadah;
use App\Models\QrToken;
use App\Models\Santri;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class IbadahAttendanceController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $guru = $request->user()->guru;
        if (! $guru) {
            return response()->json(['message' => 'Akun guru belum terhubung ke profil guru.'], 422);
        }

        $tanggal = (string) $request->query('tanggal', Carbon::today()->toDateString());
        if (! preg_match('/^\d{4}-\d{2}-\d{2}$/', $tanggal)) {
            $tanggal = Carbon::today()->toDateString();
        }

        $jadwals = JadwalIbadah::query()
            ->active()
            ->with('kelas:id,kode,nama,kelompok_gender')
            ->orderBy('jam_mulai')
            ->get();

        $selectedJadwalId = $request->filled('jadwal_ibadah_id')
            ? (int) $request->query('jadwal_ibadah_id')
            : $jadwals->first()?->id;

        $selectedJadwal = $jadwals->firstWhere('id', $selectedJadwalId);

        $assignedIds = $guru->assignedKelasIds();
        $mandatoryKelasIds = $selectedJadwal ? $selectedJadwal->kelas->pluck('id') : collect();
        $allowedKelasIds = $selectedJadwal
            ? $assignedIds->intersect($mandatoryKelasIds)->values()
            : $assignedIds;

        $kelasList = Kelas::query()
            ->whereIn('id', $allowedKelasIds)
            ->orderBy('nama')
            ->get(['id', 'kode', 'nama', 'kelompok_gender']);

        $selectedKelasId = $request->filled('kelas_id')
            ? (int) $request->query('kelas_id')
            : $kelasList->first()?->id;

        if ($request->filled('kelas_id') && ! $assignedIds->contains($selectedKelasId)) {
            return response()->json([
                'message' => 'Anda tidak memiliki akses presensi ibadah pada kelas tersebut.',
            ], 403);
        }

        $roster = [];
        $stats = [
            'total_santri' => 0,
            'sudah_hadir' => 0,
            'tidak_hadir' => 0,
            'belum_dipresensi' => 0,
            'persentase_hadir' => 0.0,
        ];

        if ($selectedJadwal && $selectedKelasId && $allowedKelasIds->contains($selectedKelasId)) {
            $santris = Santri::query()
                ->where('kelas_id', $selectedKelasId)
                ->where('status_aktif', true)
                ->orderBy('nama_lengkap')
                ->get(['id', 'nis', 'nama_lengkap', 'jenis_kelamin']);

            $records = PresensiIbadah::query()
                ->where('jadwal_ibadah_id', $selectedJadwal->id)
                ->whereDate('tanggal', $tanggal)
                ->whereIn('santri_id', $santris->pluck('id'))
                ->get()
                ->keyBy('santri_id');

            $roster = $santris->map(function (Santri $s) use ($records) {
                $r = $records->get($s->id);

                return [
                    'santri_id' => $s->id,
                    'nis' => $s->nis,
                    'nama_lengkap' => $s->nama_lengkap,
                    'jenis_kelamin' => $s->jenis_kelamin,
                    'presensi' => $r ? [
                        'id' => $r->id,
                        'status' => $r->status,
                        'waktu_presensi' => $r->waktu_presensi?->format('H:i'),
                        'metode_presensi' => $r->metode_presensi,
                        'keterangan' => $r->keterangan,
                    ] : null,
                ];
            })->values();

            $total = $santris->count();
            $hadir = $records->where('status', 'hadir')->count();
            $tidakHadir = $records->where('status', 'tidak_hadir')->count();

            $stats = [
                'total_santri' => $total,
                'sudah_hadir' => $hadir,
                'tidak_hadir' => $tidakHadir,
                'belum_dipresensi' => max(0, $total - $hadir - $tidakHadir),
                'persentase_hadir' => $total > 0 ? round(($hadir / $total) * 100, 1) : 0.0,
            ];
        }

        return response()->json([
            'data' => [
                'tanggal' => $tanggal,
                'jadwals' => $jadwals->map(fn (JadwalIbadah $j) => [
                    'id' => $j->id,
                    'nama_kegiatan' => $j->nama_kegiatan,
                    'jam_mulai' => substr((string) $j->jam_mulai, 0, 5),
                    'jam_selesai' => substr((string) $j->jam_selesai, 0, 5),
                    'hari' => $j->hari,
                ])->values(),
                'selected_jadwal_id' => $selectedJadwal?->id,
                'kelas_list' => $kelasList,
                'selected_kelas_id' => $selectedKelasId,
                'stats' => $stats,
                'roster' => $roster,
            ],
        ]);
    }

    public function scanQr(Request $request): JsonResponse
    {
        $guru = $request->user()->guru;
        if (! $guru) {
            return response()->json(['message' => 'Akun guru belum terhubung ke profil guru.'], 422);
        }

        $validated = $request->validate([
            'token' => ['required', 'string', 'max:200'],
            'jadwal_ibadah_id' => ['required', 'integer', 'exists:jadwal_ibadah,id'],
            'tanggal' => ['nullable', 'date', 'before_or_equal:today'],
        ]);

        $jadwal = JadwalIbadah::query()->with('kelas:id')->findOrFail($validated['jadwal_ibadah_id']);
        if (! $jadwal->status_aktif) {
            return response()->json([
                'message' => "Jadwal {$jadwal->nama_kegiatan} sedang nonaktif.",
            ], 422);
        }

        $qrToken = QrToken::query()
            ->where('token', trim($validated['token']))
            ->where('is_active', true)
            ->with(['santri.kelas:id,nama'])
            ->first();

        if (! $qrToken || ($qrToken->expires_at && $qrToken->expires_at->isPast())) {
            return response()->json(['message' => 'QR Code tidak valid atau sudah tidak aktif.'], 422);
        }

        $santri = $qrToken->santri;
        if (! $santri || ! $santri->status_aktif) {
            return response()->json(['message' => 'Data santri tidak ditemukan atau nonaktif.'], 422);
        }

        if (! $guru->assignedKelasIds()->contains($santri->kelas_id)) {
            return response()->json([
                'message' => "Santri {$santri->nama_lengkap} di luar kelas binaan/ajar Anda.",
            ], 403);
        }

        if (! $jadwal->kelas->pluck('id')->contains($santri->kelas_id)) {
            return response()->json([
                'message' => "Kelas {$santri->kelas?->nama} tidak terdaftar wajib untuk {$jadwal->nama_kegiatan}.",
            ], 422);
        }

        $tanggal = $validated['tanggal'] ?? Carbon::today()->toDateString();

        $existingActive = PresensiIbadah::query()
            ->where('santri_id', $santri->id)
            ->where('jenis_kegiatan', $jadwal->nama_kegiatan)
            ->whereDate('tanggal', $tanggal)
            ->first();

        if ($existingActive && $existingActive->status === 'hadir') {
            return response()->json([
                'message' => "Presensi ganda ditolak: {$santri->nama_lengkap} sudah tercatat HADIR pada {$jadwal->nama_kegiatan} tanggal {$tanggal}.",
            ], 422);
        }

        $wasAbsent = $existingActive?->status === 'tidak_hadir';

        $serverNow = now();
        $setting = PengaturanSistem::current();
        $toleransi = (int) ($setting?->batas_keterlambatan_menit ?? 15);
        $jamMulaiStr = strlen((string) $jadwal->jam_mulai) === 5 ? $jadwal->jam_mulai.':00' : (string) $jadwal->jam_mulai;
        $jamSelesaiStr = strlen((string) $jadwal->jam_selesai) === 5 ? $jadwal->jam_selesai.':00' : (string) $jadwal->jam_selesai;
        $startTime = Carbon::createFromFormat('Y-m-d H:i:s', "{$tanggal} {$jamMulaiStr}");
        $endTime = Carbon::createFromFormat('Y-m-d H:i:s', "{$tanggal} {$jamSelesaiStr}");
        $deadline = $startTime->copy()->addMinutes($toleransi);
        $isLate = $serverNow->greaterThan($deadline);
        $menitTerlambat = $isLate ? (int) $startTime->diffInMinutes($serverNow) : 0;
        $durasiTerlambat = $isLate ? $this->formatDurasiTerlambat($menitTerlambat) : '';
        $jamScan = $serverNow->format('H:i');
        $keterangan = $isLate
            ? ($serverNow->greaterThan($endTime)
                ? "Terlambat {$durasiTerlambat} (Scan {$jamScan} · lewat jam selesai)"
                : "Terlambat {$durasiTerlambat} (Scan {$jamScan})")
            : null;

        $record = DB::transaction(function () use ($guru, $santri, $jadwal, $tanggal, $serverNow, $keterangan, $wasAbsent) {
            $record = PresensiIbadah::query()->withTrashed()->updateOrCreate(
                [
                    'santri_id' => $santri->id,
                    'jadwal_ibadah_id' => $jadwal->id,
                    'tanggal' => $tanggal,
                ],
                [
                    'kelas_id' => $santri->kelas_id,
                    'jenis_kegiatan' => $jadwal->nama_kegiatan,
                    'guru_id' => $guru->id,
                    'waktu_presensi' => $serverNow,
                    'status' => 'hadir',
                    'keterangan' => $keterangan,
                    'metode_presensi' => 'qr',
                    'deleted_at' => null,
                ],
            );

            $actionDesc = $wasAbsent
                ? "Memperbarui status tidak_hadir menjadi HADIR via Scan QR {$jadwal->nama_kegiatan} santri {$santri->nama_lengkap} oleh {$guru->nama}"
                : "Presensi QR {$jadwal->nama_kegiatan} santri {$santri->nama_lengkap} oleh {$guru->nama}";

            ActivityLog::record(
                'presensi_ibadah.scan_qr',
                $actionDesc.($keterangan ? " ({$keterangan})." : '.'),
                $record,
            );

            return $record;
        });

        return response()->json([
            'message' => $wasAbsent
                ? ($isLate
                    ? "{$santri->nama_lengkap} diperbarui dari Tidak Hadir → HADIR (Terlambat {$durasiTerlambat})."
                    : "{$santri->nama_lengkap} diperbarui dari Tidak Hadir → HADIR.")
                : ($isLate
                    ? "{$santri->nama_lengkap} tercatat HADIR pada {$jadwal->nama_kegiatan} (Terlambat {$durasiTerlambat})."
                    : "{$santri->nama_lengkap} tercatat HADIR pada {$jadwal->nama_kegiatan}."),
            'data' => [
                'id' => $record->id,
                'santri' => [
                    'id' => $santri->id,
                    'nis' => $santri->nis,
                    'nama_lengkap' => $santri->nama_lengkap,
                    'kelas' => $santri->kelas?->nama ?? '-',
                ],
                'jenis_kegiatan' => $jadwal->nama_kegiatan,
                'status' => 'hadir',
                'waktu_presensi' => $serverNow->format('H:i:s'),
                'is_terlambat' => $isLate,
                'menit_terlambat' => $menitTerlambat,
                'keterangan' => $keterangan,
            ],
        ]);
    }

    public function manualInput(Request $request): JsonResponse
    {
        $guru = $request->user()->guru;
        if (! $guru) {
            return response()->json(['message' => 'Akun guru belum terhubung ke profil guru.'], 422);
        }

        $validated = $request->validate([
            'santri_id' => ['required', 'integer', 'exists:santris,id'],
            'jadwal_ibadah_id' => ['required', 'integer', 'exists:jadwal_ibadah,id'],
            'tanggal' => ['nullable', 'date', 'before_or_equal:today'],
            'status' => ['required', Rule::in(['hadir', 'tidak_hadir'])],
            'keterangan' => ['nullable', 'string', 'max:500'],
        ]);

        $jadwal = JadwalIbadah::query()->with('kelas:id')->findOrFail($validated['jadwal_ibadah_id']);
        if (! $jadwal->status_aktif) {
            return response()->json(['message' => "Jadwal {$jadwal->nama_kegiatan} sedang nonaktif."], 422);
        }

        $santri = Santri::query()->findOrFail($validated['santri_id']);
        if (! $guru->assignedKelasIds()->contains($santri->kelas_id)) {
            return response()->json(['message' => 'Anda tidak memiliki akses pada kelas santri ini.'], 403);
        }

        if (! $jadwal->kelas->pluck('id')->contains($santri->kelas_id)) {
            return response()->json(['message' => "Kelas santri tidak terdaftar pada {$jadwal->nama_kegiatan}."], 422);
        }

        $tanggal = $validated['tanggal'] ?? Carbon::today()->toDateString();
        $serverNow = now();

        $record = DB::transaction(function () use ($guru, $santri, $jadwal, $tanggal, $validated, $serverNow) {
            $record = PresensiIbadah::query()->withTrashed()->updateOrCreate(
                [
                    'santri_id' => $santri->id,
                    'jenis_kegiatan' => $jadwal->nama_kegiatan,
                    'tanggal' => $tanggal,
                ],
                [
                    'kelas_id' => $santri->kelas_id,
                    'jadwal_ibadah_id' => $jadwal->id,
                    'guru_id' => $guru->id,
                    'waktu_presensi' => $validated['status'] === 'hadir' ? $serverNow : null,
                    'status' => $validated['status'],
                    'keterangan' => $validated['keterangan'] ?? null,
                    'metode_presensi' => 'manual',
                    'deleted_at' => null,
                ],
            );

            ActivityLog::record(
                'presensi_ibadah.manual_input',
                "Presensi manual {$jadwal->nama_kegiatan} ({$validated['status']}) untuk {$santri->nama_lengkap} oleh {$guru->nama}.",
                $record,
            );

            return $record;
        });

        return response()->json([
            'message' => "Presensi {$jadwal->nama_kegiatan} {$santri->nama_lengkap} disimpan sebagai ".strtoupper(str_replace('_', ' ', $record->status)).'.',
            'data' => [
                'id' => $record->id,
                'status' => $record->status,
                'waktu_presensi' => $record->waktu_presensi?->format('H:i'),
            ],
        ]);
    }

    public function markRemainingAbsent(Request $request): JsonResponse
    {
        $guru = $request->user()->guru;
        if (! $guru) {
            return response()->json(['message' => 'Akun guru belum terhubung ke profil guru.'], 422);
        }

        $validated = $request->validate([
            'jadwal_ibadah_id' => ['required', 'integer', 'exists:jadwal_ibadah,id'],
            'kelas_id' => ['required', 'integer', 'exists:kelas,id'],
            'tanggal' => ['nullable', 'date', 'before_or_equal:today'],
        ]);

        $jadwal = JadwalIbadah::query()->with('kelas:id')->findOrFail($validated['jadwal_ibadah_id']);
        if (! $jadwal->status_aktif) {
            return response()->json(['message' => "Jadwal {$jadwal->nama_kegiatan} sedang nonaktif."], 422);
        }

        $kelasId = (int) $validated['kelas_id'];
        if (! $guru->assignedKelasIds()->contains($kelasId)) {
            return response()->json([
                'message' => 'Anda tidak memiliki akses presensi ibadah pada kelas tersebut.',
            ], 403);
        }

        if (! $jadwal->kelas->pluck('id')->contains($kelasId)) {
            return response()->json([
                'message' => "Kelas tersebut tidak terdaftar wajib untuk {$jadwal->nama_kegiatan}.",
            ], 422);
        }

        $tanggal = $validated['tanggal'] ?? Carbon::today()->toDateString();

        $santris = Santri::query()
            ->where('kelas_id', $kelasId)
            ->where('status_aktif', true)
            ->get(['id', 'kelas_id']);

        $existingIds = PresensiIbadah::query()
            ->where('jenis_kegiatan', $jadwal->nama_kegiatan)
            ->whereDate('tanggal', $tanggal)
            ->whereIn('santri_id', $santris->pluck('id'))
            ->pluck('santri_id');

        $remaining = $santris->whereNotIn('id', $existingIds)->values();

        $count = DB::transaction(function () use ($remaining, $guru, $jadwal, $tanggal) {
            $marked = 0;
            foreach ($remaining as $santri) {
                PresensiIbadah::query()->withTrashed()->updateOrCreate(
                    [
                        'santri_id' => $santri->id,
                        'jenis_kegiatan' => $jadwal->nama_kegiatan,
                        'tanggal' => $tanggal,
                    ],
                    [
                        'kelas_id' => $santri->kelas_id,
                        'jadwal_ibadah_id' => $jadwal->id,
                        'guru_id' => $guru->id,
                        'waktu_presensi' => null,
                        'status' => 'tidak_hadir',
                        'keterangan' => 'Tidak melakukan scan / ditandai tidak hadir oleh guru',
                        'metode_presensi' => 'manual',
                        'deleted_at' => null,
                    ],
                );
                $marked++;
            }

            if ($marked > 0) {
                ActivityLog::record(
                    'presensi_ibadah.mark_remaining_absent',
                    "Menandai {$marked} santri belum presensi {$jadwal->nama_kegiatan} sebagai tidak hadir oleh {$guru->nama}.",
                    $jadwal,
                    null,
                    ['kelas_id' => $remaining->first()->kelas_id, 'tanggal' => $tanggal, 'marked_count' => $marked],
                );
            }

            return $marked;
        });

        return response()->json([
            'message' => $count > 0
                ? "{$count} santri yang belum presensi ditandai TIDAK HADIR pada {$jadwal->nama_kegiatan}."
                : 'Semua santri pada kelas ini sudah memiliki catatan presensi.',
            'data' => [
                'marked_count' => $count,
            ],
        ]);
    }

    private function formatDurasiTerlambat(int $menit): string
    {
        if ($menit < 60) {
            return "{$menit} menit";
        }

        $jam = intdiv($menit, 60);
        $sisa = $menit % 60;

        return $sisa > 0 ? "{$jam} jam {$sisa} menit" : "{$jam} jam";
    }
}
