<?php

namespace App\Http\Controllers\Api\V1\Santri;

use App\Http\Controllers\Controller;
use App\Models\AbsensiSantri;
use App\Models\Jadwal;
use App\Models\JadwalIbadah;
use App\Models\PengaturanSistem;
use App\Models\PertemuanPelajaran;
use App\Models\PresensiIbadah;
use App\Models\PresensiPertemuan;
use App\Models\QrToken;
use App\Models\Santri;
use App\Models\Semester;
use App\Models\User;
use App\Services\PertemuanAttendanceService;
use App\Support\IndonesianDay;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class SantriPortalController extends Controller
{
    public function jadwal(Request $request): JsonResponse
    {
        $santri = $request->user()->santri()->with('kelas:id,nama,kode')->first();
        $semesters = Semester::query()
            ->with('tahunAjaran:id,nama')
            ->orderByDesc('is_active')
            ->orderByDesc('tanggal_mulai')
            ->orderByDesc('id')
            ->get();

        $activeSemester = $semesters->firstWhere('is_active', true) ?? $semesters->first();
        $selectedSemesterId = $request->filled('semester_id')
            ? (int) $request->query('semester_id')
            : $activeSemester?->id;

        $semesterPayload = $semesters->map(fn (Semester $s) => [
            'id' => $s->id,
            'nama' => $s->nama,
            'tahun_ajaran' => $s->tahunAjaran?->nama ?? '-',
            'is_active' => (bool) $s->is_active,
            'label' => trim(ucfirst($s->nama).' '.($s->tahunAjaran?->nama ?? '')),
        ])->values();

        if (! $santri || ! $santri->kelas_id) {
            return response()->json([
                'data' => [
                    'kelas' => null,
                    'semesters' => $semesterPayload,
                    'selected_semester_id' => $selectedSemesterId,
                    'items' => [],
                ],
            ]);
        }

        $dayOrder = array_flip(IndonesianDay::VALID_DAYS);

        $items = Jadwal::query()
            ->where('kelas_id', $santri->kelas_id)
            ->where('is_active', true)
            ->when($selectedSemesterId, fn ($q) => $q->where('semester_id', $selectedSemesterId))
            ->with([
                'mataPelajaran:id,kode,nama',
                'guru:id,nip,nama,no_hp,foto,updated_at',
                'tahunAjaran:id,nama',
                'semester:id,nama',
            ])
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
                'kelas' => $santri->kelas?->nama ?? '-',
                'guru_id' => $j->guru_id,
                'guru' => $j->guru?->nama,
                'guru_nip' => $j->guru?->nip,
                'guru_no_hp' => $j->guru?->no_hp,
                'guru_foto_url' => $j->guru?->foto
                    ? "/api/v1/media/gurus/{$j->guru->id}/photo?v=".($j->guru->updated_at?->timestamp ?? 0)
                    : null,
                'target_pertemuan' => (int) ($j->target_pertemuan ?: 16),
                'tahun_ajaran' => $j->tahunAjaran?->nama,
                'semester' => $j->semester?->nama,
            ]);

        return response()->json([
            'data' => [
                'kelas' => $santri->kelas,
                'semesters' => $semesterPayload,
                'selected_semester_id' => $selectedSemesterId,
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

        $santri = $request->user()->santri()->with('kelas:id,nama,kode')->first();
        if (! $santri) {
            return response()->json([
                'data' => [
                    'bulan' => $bulan,
                    'santri' => null,
                    'semester_summary' => [],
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
                'santri' => [
                    'nis' => $santri->nis,
                    'nama_lengkap' => $santri->nama_lengkap,
                    'kelas' => $santri->kelas?->nama ?? '-',
                    'status_aktif' => (bool) $santri->status_aktif,
                ],
                'semester_summary' => $this->buildSemesterSummary($santri),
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

    public function riwayatKehadiranPdf(Request $request): Response
    {
        $santri = $request->user()->santri()->with('kelas:id,nama,kode')->first();
        if (! $santri) {
            abort(422, 'Akun santri belum terhubung ke profil santri.');
        }

        $setting = PengaturanSistem::current();
        $namaPondok = $setting?->nama_pondok ?? 'Pondok Pesantren Ulul Albab Makassar';
        $alamatPondok = $setting?->alamat_pondok ?? 'Makassar, Sulawesi Selatan';

        $logoPath = public_path('images/logo-pondok.png');
        if (! is_file($logoPath)) {
            $logoPath = base_path('../frontend/public/logo-pondok.png');
        }
        $logoDataUri = is_file($logoPath)
            ? 'data:image/png;base64,'.base64_encode((string) file_get_contents($logoPath))
            : null;

        $kepsekName = User::query()->role('kepsek')->value('name') ?? 'Kepala Sekolah';

        $bulanIndo = [
            1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April',
            5 => 'Mei', 6 => 'Juni', 7 => 'Juli', 8 => 'Agustus',
            9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember',
        ];
        $now = now();
        $tanggalCetakIndo = $now->day.' '.($bulanIndo[$now->month] ?? $now->format('F')).' '.$now->year;

        $pdf = Pdf::loadView('pdf.santri-riwayat-semester', [
            'namaPondok' => $namaPondok,
            'alamatPondok' => $alamatPondok,
            'logoDataUri' => $logoDataUri,
            'santri' => [
                'nis' => $santri->nis,
                'nama_lengkap' => $santri->nama_lengkap,
                'kelas' => $santri->kelas?->nama ?? '-',
                'status_aktif' => (bool) $santri->status_aktif,
            ],
            'rows' => $this->buildSemesterSummary($santri),
            'kepsekName' => $kepsekName,
            'printedAt' => $now->format('d/m/Y H:i'),
            'tanggalCetakIndo' => $tanggalCetakIndo,
        ])->setPaper('a4', 'portrait');

        $response = $pdf->stream('riwayat-kehadiran-'.$santri->nis.'-'.$now->format('Ymd-His').'.pdf');
        $response->headers->set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');

        return $response;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function buildSemesterSummary(Santri $santri): array
    {
        $semesters = Semester::query()
            ->with('tahunAjaran:id,nama')
            ->orderBy('tanggal_mulai')
            ->orderBy('id')
            ->get();

        $rows = [];
        foreach ($semesters as $sem) {
            $pertemuans = $santri->kelas_id
                ? PertemuanPelajaran::query()
                    ->where('kelas_id', $santri->kelas_id)
                    ->where('semester_id', $sem->id)
                    ->with(['presensis' => fn ($q) => $q->where('santri_id', $santri->id)])
                    ->get()
                : collect();

            if ($pertemuans->isNotEmpty()) {
                PertemuanAttendanceService::syncMany($pertemuans);
                $pertemuans->load(['presensis' => fn ($q) => $q->where('santri_id', $santri->id)]);
            }

            $totalPertemuan = $pertemuans->count();
            $presList = $pertemuans->map(fn (PertemuanPelajaran $p) => $p->presensis->first())->filter();
            $kHadir = $presList->where('status', 'hadir')->count();
            $kTelat = $presList->where('status', 'terlambat')->count();
            $kSakit = $presList->where('status', 'sakit')->count();
            $kIzin = $presList->where('status', 'izin')->count();
            $kAlfa = $presList->where('status', 'alfa')->count();
            $persenKelas = $totalPertemuan > 0 ? round((($kHadir + $kTelat) / $totalPertemuan) * 100, 1) : 0.0;

            $ibadahRecords = PresensiIbadah::query()
                ->where('santri_id', $santri->id)
                ->when(
                    $sem->tanggal_mulai && $sem->tanggal_selesai,
                    fn ($q) => $q->whereBetween('tanggal', [
                        $sem->tanggal_mulai->toDateString(),
                        $sem->tanggal_selesai->toDateString(),
                    ]),
                )
                ->get();

            $dhuhaAll = $ibadahRecords->where('jenis_kegiatan', 'Sholat Dhuha');
            $dzuhurAll = $ibadahRecords->where('jenis_kegiatan', 'Sholat Dzuhur');
            $dhuhaHadir = $dhuhaAll->where('status', 'hadir')->count();
            $dhuhaTotal = $dhuhaAll->count();
            $dzuhurHadir = $dzuhurAll->where('status', 'hadir')->count();
            $dzuhurTotal = $dzuhurAll->count();
            $ibadahTotal = $dhuhaTotal + $dzuhurTotal;
            $ibadahHadir = $dhuhaHadir + $dzuhurHadir;
            $persenIbadah = $ibadahTotal > 0 ? round(($ibadahHadir / $ibadahTotal) * 100, 1) : 0.0;

            $rows[] = [
                'semester_id' => $sem->id,
                'semester_label' => trim(($sem->tahunAjaran?->nama ?? '').' '.ucfirst($sem->nama)),
                'is_active' => (bool) $sem->is_active,
                'status_santri' => $santri->status_aktif ? 'AKTIF' : 'NONAKTIF',
                'kelas' => [
                    'total_pertemuan' => $totalPertemuan,
                    'hadir' => $kHadir,
                    'terlambat' => $kTelat,
                    'sakit' => $kSakit,
                    'izin' => $kIzin,
                    'alfa' => $kAlfa,
                    'persentase' => $persenKelas,
                ],
                'ibadah' => [
                    'dhuha_hadir' => $dhuhaHadir,
                    'dhuha_total' => $dhuhaTotal,
                    'dzuhur_hadir' => $dzuhurHadir,
                    'dzuhur_total' => $dzuhurTotal,
                    'persentase' => $persenIbadah,
                ],
            ];
        }

        return $rows;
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

    public function pertemuan(Request $request): JsonResponse
    {
        $santri = $request->user()->santri()->with('kelas:id,kode,nama')->first();
        $semesters = Semester::query()
            ->with('tahunAjaran:id,nama')
            ->orderByDesc('is_active')
            ->orderByDesc('tanggal_mulai')
            ->orderByDesc('id')
            ->get();

        $activeSemester = $semesters->firstWhere('is_active', true) ?? $semesters->first();
        $selectedSemesterId = $request->filled('semester_id')
            ? (int) $request->query('semester_id')
            : $activeSemester?->id;

        $semesterPayload = $semesters->map(fn (Semester $s) => [
            'id' => $s->id,
            'nama' => $s->nama,
            'tahun_ajaran' => $s->tahunAjaran?->nama ?? '-',
            'is_active' => (bool) $s->is_active,
            'label' => trim($s->nama.' '.($s->tahunAjaran?->nama ?? '')),
        ])->values();

        if (! $santri || ! $santri->kelas_id) {
            return response()->json([
                'data' => [
                    'semesters' => $semesterPayload,
                    'selected_semester_id' => $selectedSemesterId,
                    'kelas' => null,
                    'rekap_mapel' => [],
                    'riwayat' => [],
                ],
            ]);
        }

        $jadwals = Jadwal::query()
            ->where('kelas_id', $santri->kelas_id)
            ->where('is_active', true)
            ->when($selectedSemesterId, fn ($q) => $q->where('semester_id', $selectedSemesterId))
            ->with(['mataPelajaran:id,kode,nama', 'guru:id,nama'])
            ->orderByRaw("FIELD(hari, 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'ahad')")
            ->orderBy('jam_mulai')
            ->get();

        $pertemuanByJadwal = PertemuanPelajaran::query()
            ->where('kelas_id', $santri->kelas_id)
            ->when($selectedSemesterId, fn ($q) => $q->where('semester_id', $selectedSemesterId))
            ->with([
                'mataPelajaran:id,nama',
                'guru:id,nama',
                'jadwal:id,target_pertemuan',
                'presensis' => fn ($q) => $q->where('santri_id', $santri->id),
            ])
            ->orderByDesc('tanggal')
            ->orderByDesc('id')
            ->get();

        PertemuanAttendanceService::syncMany($pertemuanByJadwal);
        $pertemuanByJadwal->load([
            'presensis' => fn ($q) => $q->where('santri_id', $santri->id),
        ]);

        $grouped = $pertemuanByJadwal->groupBy('jadwal_id');

        $rekapMapel = $jadwals->map(function (Jadwal $j) use ($grouped) {
            $items = $grouped->get($j->id, collect());
            $terlaksana = $items->count();
            $target = (int) ($j->target_pertemuan ?: 16);

            $presList = $items->map(fn (PertemuanPelajaran $p) => $p->presensis->first())->filter();
            $hadir = $presList->where('status', 'hadir')->count();
            $terlambat = $presList->where('status', 'terlambat')->count();
            $sakit = $presList->where('status', 'sakit')->count();
            $izin = $presList->where('status', 'izin')->count();
            $alfa = $presList->where('status', 'alfa')->count();
            $persen = $terlaksana > 0 ? round((($hadir + $terlambat) / $terlaksana) * 100, 1) : 0.0;

            $timeline = $items
                ->sortBy('pertemuan_ke')
                ->values()
                ->map(function (PertemuanPelajaran $p) {
                    /** @var PresensiPertemuan|null $pres */
                    $pres = $p->presensis->first();
                    $hariLabel = IndonesianDay::label(IndonesianDay::fromCarbon($p->tanggal));

                    return [
                        'id' => $p->id,
                        'pertemuan_ke' => $p->pertemuan_ke,
                        'tanggal' => $p->tanggal->toDateString(),
                        'hari_label' => $hariLabel,
                        'tanggal_indo' => "{$hariLabel}, ".$p->tanggal->format('d-m-Y'),
                        'materi' => $p->materi,
                        'catatan' => $p->catatan,
                        'status_pertemuan' => $p->status,
                        'status_kehadiran' => $pres?->status ?? 'belum',
                        'waktu_presensi' => $pres?->waktu_presensi ? substr((string) $pres->waktu_presensi, 0, 8) : null,
                        'metode_presensi' => $pres?->metode_presensi,
                        'keterangan' => $pres?->keterangan,
                    ];
                })->values();

            return [
                'jadwal_id' => $j->id,
                'mata_pelajaran' => $j->mataPelajaran?->nama ?? '-',
                'kode_mapel' => $j->mataPelajaran?->kode ?? '-',
                'guru' => $j->guru?->nama ?? '-',
                'hari_label' => IndonesianDay::label($j->hari),
                'jam' => substr((string) $j->jam_mulai, 0, 5).'–'.substr((string) $j->jam_selesai, 0, 5),
                'terlaksana' => $terlaksana,
                'target_pertemuan' => $target,
                'hadir' => $hadir,
                'terlambat' => $terlambat,
                'sakit' => $sakit,
                'izin' => $izin,
                'alfa' => $alfa,
                'persentase_hadir' => $persen,
                'pertemuans' => $timeline,
            ];
        })->values();

        $riwayat = $pertemuanByJadwal->take(50)->map(function (PertemuanPelajaran $p) {
            /** @var PresensiPertemuan|null $pres */
            $pres = $p->presensis->first();

            return [
                'id' => $p->id,
                'tanggal' => $p->tanggal->toDateString(),
                'pertemuan_ke' => $p->pertemuan_ke,
                'mata_pelajaran' => $p->mataPelajaran?->nama ?? '-',
                'guru' => $p->guru?->nama ?? '-',
                'materi' => $p->materi,
                'status' => $pres?->status ?? 'belum',
                'waktu_presensi' => $pres?->waktu_presensi ? substr((string) $pres->waktu_presensi, 0, 8) : null,
                'keterangan' => $pres?->keterangan,
            ];
        })->values();

        return response()->json([
            'data' => [
                'semesters' => $semesterPayload,
                'selected_semester_id' => $selectedSemesterId,
                'kelas' => $santri->kelas,
                'santri' => [
                    'nis' => $santri->nis,
                    'nama_lengkap' => $santri->nama_lengkap,
                ],
                'rekap_mapel' => $rekapMapel,
                'riwayat' => $riwayat,
            ],
        ]);
    }
}
