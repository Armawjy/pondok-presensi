<?php

namespace App\Http\Controllers\Api\V1\Santri;

use App\Http\Controllers\Controller;
use App\Models\AbsensiSantri;
use App\Models\Jadwal;
use App\Models\JadwalIbadah;
use App\Models\PengaturanSistem;
use App\Models\PresensiIbadah;
use App\Models\QrToken;
use App\Support\IndonesianDay;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SantriPortalController extends Controller
{
    public function jadwal(Request $request): JsonResponse
    {
        $santri = $request->user()->santri()->with('kelas:id,nama,kode')->first();
        if (! $santri || ! $santri->kelas_id) {
            return response()->json([
                'data' => [
                    'kelas' => null,
                    'items' => [],
                ],
            ]);
        }

        $dayOrder = array_flip(IndonesianDay::VALID_DAYS);

        $items = Jadwal::query()
            ->where('kelas_id', $santri->kelas_id)
            ->where('is_active', true)
            ->with(['mataPelajaran:id,kode,nama', 'guru:id,nama', 'tahunAjaran:id,nama', 'semester:id,nama'])
            ->get()
            ->sortBy(fn ($item) => sprintf('%d-%s', $dayOrder[$item->hari] ?? 99, $item->jam_mulai))
            ->values()
            ->map(fn ($j) => [
                'id' => $j->id,
                'hari' => $j->hari,
                'hari_label' => IndonesianDay::label($j->hari),
                'jam_mulai' => substr((string) $j->jam_mulai, 0, 5),
                'jam_selesai' => substr((string) $j->jam_selesai, 0, 5),
                'mata_pelajaran' => $j->mataPelajaran?->nama,
                'kode_mapel' => $j->mataPelajaran?->kode,
                'guru' => $j->guru?->nama,
                'tahun_ajaran' => $j->tahunAjaran?->nama,
                'semester' => $j->semester?->nama,
            ]);

        return response()->json([
            'data' => [
                'kelas' => $santri->kelas,
                'items' => $items,
            ],
        ]);
    }

    public function riwayatKehadiran(Request $request): JsonResponse
    {
        $bulan = (string) $request->query('bulan', Carbon::today()->format('Y-m'));
        if (! preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $bulan)) {
            $bulan = Carbon::today()->format('Y-m');
        }

        $start = Carbon::createFromFormat('Y-m', $bulan)->startOfMonth();
        $end = $start->copy()->endOfMonth();

        $santri = $request->user()->santri;
        if (! $santri) {
            return response()->json([
                'data' => [
                    'bulan' => $bulan,
                    'summary' => ['hadir' => 0, 'terlambat' => 0, 'sakit' => 0, 'izin' => 0, 'alfa' => 0, 'izin_pulang' => 0],
                    'items' => [],
                ],
            ]);
        }

        $records = AbsensiSantri::query()
            ->where('santri_id', $santri->id)
            ->whereBetween('tanggal', [$start->toDateString(), $end->toDateString()])
            ->orderByDesc('tanggal')
            ->get();

        $summary = [
            'hadir' => $records->where('status', 'hadir')->count(),
            'terlambat' => $records->where('status', 'terlambat')->count(),
            'sakit' => $records->where('status', 'sakit')->count(),
            'izin' => $records->where('status', 'izin')->count(),
            'alfa' => $records->where('status', 'alfa')->count(),
            'izin_pulang' => $records->where('status', 'izin_pulang')->count(),
        ];

        return response()->json([
            'data' => [
                'bulan' => $bulan,
                'summary' => $summary,
                'items' => $records->map(fn ($r) => [
                    'id' => $r->id,
                    'tanggal' => $r->tanggal->toDateString(),
                    'hari' => IndonesianDay::label(IndonesianDay::fromCarbon($r->tanggal)),
                    'status' => $r->status,
                    'waktu_datang' => $r->waktu_datang?->format('H:i'),
                    'waktu_pulang' => $r->waktu_pulang?->format('H:i'),
                    'menit_terlambat' => (int) $r->menit_terlambat,
                    'keterangan' => $r->keterangan,
                ])->values(),
            ],
        ]);
    }

    public function ibadah(Request $request): JsonResponse
    {
        $bulan = (string) $request->query('bulan', Carbon::today()->format('Y-m'));
        if (! preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $bulan)) {
            $bulan = Carbon::today()->format('Y-m');
        }

        $start = Carbon::createFromFormat('Y-m', $bulan)->startOfMonth();
        $end = $start->copy()->endOfMonth();

        $santri = $request->user()->santri;
        if (! $santri) {
            return response()->json([
                'data' => [
                    'bulan' => $bulan,
                    'jadwal' => [],
                    'summary' => [
                        'dhuha_hadir' => 0, 'dhuha_tidak_hadir' => 0,
                        'dzuhur_hadir' => 0, 'dzuhur_tidak_hadir' => 0,
                    ],
                    'items' => [],
                ],
            ]);
        }

        $jadwal = JadwalIbadah::query()
            ->active()
            ->when($santri->kelas_id, fn ($q) => $q->whereHas('kelas', fn ($kq) => $kq->where('kelas.id', $santri->kelas_id)))
            ->orderBy('jam_mulai')
            ->get()
            ->map(fn ($ji) => [
                'id' => $ji->id,
                'nama_kegiatan' => $ji->nama_kegiatan,
                'hari' => $ji->hari,
                'jam_mulai' => substr((string) $ji->jam_mulai, 0, 5),
                'jam_selesai' => substr((string) $ji->jam_selesai, 0, 5),
                'keterangan' => $ji->keterangan,
            ])->values();

        $records = PresensiIbadah::query()
            ->where('santri_id', $santri->id)
            ->whereBetween('tanggal', [$start->toDateString(), $end->toDateString()])
            ->orderByDesc('tanggal')
            ->orderBy('jenis_kegiatan')
            ->get();

        $summary = [
            'dhuha_hadir' => $records->where('jenis_kegiatan', 'Sholat Dhuha')->where('status', 'hadir')->count(),
            'dhuha_tidak_hadir' => $records->where('jenis_kegiatan', 'Sholat Dhuha')->where('status', 'tidak_hadir')->count(),
            'dzuhur_hadir' => $records->where('jenis_kegiatan', 'Sholat Dzuhur')->where('status', 'hadir')->count(),
            'dzuhur_tidak_hadir' => $records->where('jenis_kegiatan', 'Sholat Dzuhur')->where('status', 'tidak_hadir')->count(),
        ];

        return response()->json([
            'data' => [
                'bulan' => $bulan,
                'jadwal' => $jadwal,
                'summary' => $summary,
                'items' => $records->map(fn ($r) => [
                    'id' => $r->id,
                    'tanggal' => $r->tanggal->toDateString(),
                    'hari' => IndonesianDay::label(IndonesianDay::fromCarbon($r->tanggal)),
                    'jenis_kegiatan' => $r->jenis_kegiatan,
                    'status' => $r->status,
                    'waktu_presensi' => $r->waktu_presensi?->format('H:i'),
                    'metode_presensi' => $r->metode_presensi,
                    'keterangan' => $r->keterangan,
                ])->values(),
            ],
        ]);
    }

    public function qrCard(Request $request): JsonResponse
    {
        $santri = $request->user()->santri()->with(['kelas:id,nama,kode', 'activeQrToken'])->first();
        if (! $santri) {
            return response()->json(['message' => 'Akun santri belum terhubung ke profil santri.'], 422);
        }

        $token = $santri->activeQrToken ?? QrToken::query()->create([
            'santri_id' => $santri->id,
            'token' => QrToken::generateSecureToken(),
            'is_active' => true,
            'generated_by' => $request->user()?->id,
            'generated_at' => now(),
        ]);

        return response()->json([
            'data' => [
                'nama_pondok' => PengaturanSistem::current()?->nama_pondok ?? 'Pondok Pesantren',
                'nis' => $santri->nis,
                'nama_lengkap' => $santri->nama_lengkap,
                'jenis_kelamin' => $santri->jenis_kelamin,
                'kelas' => $santri->kelas?->nama ?? '-',
                'foto_url' => $santri->foto
                    ? "/api/v1/media/santris/{$santri->id}/photo?v=".($santri->updated_at?->timestamp ?? 0)
                    : null,
                'token' => $token->token,
                'generated_at' => $token->generated_at?->toIso8601String(),
                'status_aktif' => (bool) $santri->status_aktif,
            ],
        ]);
    }
}
