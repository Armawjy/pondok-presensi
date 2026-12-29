<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AbsensiGuru;
use App\Models\AbsensiSantri;
use App\Models\Guru;
use App\Models\Jadwal;
use App\Models\JadwalIbadah;
use App\Models\Kelas;
use App\Models\PengajuanIzin;
use App\Models\PertemuanPelajaran;
use App\Models\PresensiIbadah;
use App\Models\Santri;
use App\Models\Semester;
use App\Models\User;
use App\Services\PertemuanAttendanceService;
use App\Support\IndonesianDay;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

class DashboardController extends Controller
{
    public function admin(Request $request): JsonResponse
    {
        $days = (int) $request->query('days', 7);
        if (! in_array($days, [7, 30], true)) {
            $days = 7;
        }

        $today = Carbon::today();
        $todayStr = $today->toDateString();
        $startDate = $today->copy()->subDays($days - 1)->toDateString();

        $santriCounts = Santri::query()
            ->where('status_aktif', true)
            ->selectRaw("SUM(CASE WHEN jenis_kelamin = 'putra' THEN 1 ELSE 0 END) AS putra")
            ->selectRaw("SUM(CASE WHEN jenis_kelamin = 'putri' THEN 1 ELSE 0 END) AS putri")
            ->selectRaw('COUNT(*) AS total')
            ->first();

        $todaySantri = AbsensiSantri::query()
            ->whereDate('tanggal', $todayStr)
            ->selectRaw("SUM(CASE WHEN status = 'hadir' THEN 1 ELSE 0 END) AS hadir")
            ->selectRaw("SUM(CASE WHEN status = 'terlambat' THEN 1 ELSE 0 END) AS terlambat")
            ->selectRaw("SUM(CASE WHEN status = 'izin' THEN 1 ELSE 0 END) AS izin")
            ->selectRaw("SUM(CASE WHEN status = 'sakit' THEN 1 ELSE 0 END) AS sakit")
            ->selectRaw("SUM(CASE WHEN status = 'alfa' THEN 1 ELSE 0 END) AS alfa")
            ->selectRaw("SUM(CASE WHEN status = 'izin_pulang' THEN 1 ELSE 0 END) AS izin_pulang")
            ->selectRaw('COUNT(*) AS total')
            ->first();

        $ibadahTodayRows = PresensiIbadah::query()
            ->whereDate('tanggal', $todayStr)
            ->select('jenis_kegiatan')
            ->selectRaw("SUM(CASE WHEN status = 'hadir' THEN 1 ELSE 0 END) AS hadir")
            ->selectRaw("SUM(CASE WHEN status = 'tidak_hadir' THEN 1 ELSE 0 END) AS tidak_hadir")
            ->selectRaw('COUNT(*) AS total')
            ->groupBy('jenis_kegiatan')
            ->get()
            ->keyBy('jenis_kegiatan');

        $formatIbadah = static function (?object $row): array {
            $hadir = (int) ($row->hadir ?? 0);
            $tidakHadir = (int) ($row->tidak_hadir ?? 0);
            $total = (int) ($row->total ?? 0);

            return [
                'hadir' => $hadir,
                'tidak_hadir' => $tidakHadir,
                'total' => $total,
                'persentase' => $total > 0 ? round(($hadir / $total) * 100, 1) : 0.0,
            ];
        };

        $absensiByDate = AbsensiSantri::query()
            ->whereBetween('tanggal', [$startDate, $todayStr])
            ->selectRaw('DATE(tanggal) AS tgl')
            ->selectRaw("SUM(CASE WHEN status = 'hadir' THEN 1 ELSE 0 END) AS hadir")
            ->selectRaw("SUM(CASE WHEN status = 'terlambat' THEN 1 ELSE 0 END) AS terlambat")
            ->selectRaw("SUM(CASE WHEN status IN ('izin', 'sakit', 'izin_pulang') THEN 1 ELSE 0 END) AS izin_sakit")
            ->selectRaw("SUM(CASE WHEN status = 'alfa' THEN 1 ELSE 0 END) AS alfa")
            ->groupBy('tgl')
            ->get()
            ->keyBy('tgl');

        $ibadahByDate = PresensiIbadah::query()
            ->whereBetween('tanggal', [$startDate, $todayStr])
            ->selectRaw('DATE(tanggal) AS tgl')
            ->selectRaw("SUM(CASE WHEN jenis_kegiatan = 'Sholat Dhuha' AND status = 'hadir' THEN 1 ELSE 0 END) AS dhuha_hadir")
            ->selectRaw("SUM(CASE WHEN jenis_kegiatan = 'Sholat Dzuhur' AND status = 'hadir' THEN 1 ELSE 0 END) AS dzuhur_hadir")
            ->groupBy('tgl')
            ->get()
            ->keyBy('tgl');

        $chart = [];
        for ($i = $days - 1; $i >= 0; $i--) {
            $date = $today->copy()->subDays($i);
            $tgl = $date->toDateString();
            $aRow = $absensiByDate->get($tgl);
            $iRow = $ibadahByDate->get($tgl);

            $chart[] = [
                'tanggal' => $tgl,
                'label' => $date->format('d/m'),
                'hadir' => (int) ($aRow->hadir ?? 0),
                'terlambat' => (int) ($aRow->terlambat ?? 0),
                'izin_sakit' => (int) ($aRow->izin_sakit ?? 0),
                'alfa' => (int) ($aRow->alfa ?? 0),
                'dhuha_hadir' => (int) ($iRow->dhuha_hadir ?? 0),
                'dzuhur_hadir' => (int) ($iRow->dzuhur_hadir ?? 0),
            ];
        }

        $roleLabels = [
            'admin' => 'Administrator',
            'kepsek' => 'Kepala Sekolah',
            'guru' => 'Guru / Ustadz',
            'santri' => 'Santri',
        ];

        $usersByRole = collect($roleLabels)->map(function (string $label, string $roleName) {
            return [
                'role' => $roleName,
                'label' => $label,
                'total' => User::query()->role($roleName)->count(),
                'active' => User::query()->role($roleName)->where('is_active', true)->count(),
            ];
        })->values();

        return response()->json([
            'data' => [
                'role' => 'admin',
                'days' => $days,
                'reference_date' => $todayStr,
                'summary' => [
                    'total_users' => User::query()->count(),
                    'active_users' => User::query()->where('is_active', true)->count(),
                    'inactive_users' => User::query()->where('is_active', false)->count(),
                    'total_roles' => Role::query()->count(),
                    'total_permissions' => Permission::query()->count(),
                ],
                'stats' => [
                    'total_santri_putra' => (int) ($santriCounts->putra ?? 0),
                    'total_santri_putri' => (int) ($santriCounts->putri ?? 0),
                    'total_santri' => (int) ($santriCounts->total ?? 0),
                    'total_guru' => Guru::query()->where('is_active', true)->count(),
                    'total_kelas' => Kelas::query()->where('is_active', true)->count(),
                ],
                'today' => [
                    'hadir' => (int) ($todaySantri->hadir ?? 0),
                    'terlambat' => (int) ($todaySantri->terlambat ?? 0),
                    'izin' => (int) ($todaySantri->izin ?? 0),
                    'sakit' => (int) ($todaySantri->sakit ?? 0),
                    'alfa' => (int) ($todaySantri->alfa ?? 0),
                    'izin_pulang' => (int) ($todaySantri->izin_pulang ?? 0),
                    'total_tercatat' => (int) ($todaySantri->total ?? 0),
                ],
                'ibadah_today' => [
                    'dhuha' => $formatIbadah($ibadahTodayRows->get('Sholat Dhuha')),
                    'dzuhur' => $formatIbadah($ibadahTodayRows->get('Sholat Dzuhur')),
                ],
                'chart' => $chart,
                'users_by_role' => $usersByRole,
                'system' => [
                    'database_status' => 'connected',
                    'database_name' => DB::connection()->getDatabaseName(),
                    'laravel_version' => app()->version(),
                    'php_version' => PHP_VERSION,
                    'timezone' => config('app.timezone'),
                    'server_time' => now()->toIso8601String(),
                    'phase' => 'Tahap 3',
                ],
            ],
        ]);
    }

    public function kepsek(Request $request): JsonResponse
    {
        $gender = strtolower((string) $request->query('gender', 'semua'));
        if (! in_array($gender, ['semua', 'putra', 'putri'], true)) {
            $gender = 'semua';
        }

        $days = (int) $request->query('days', 14);
        if (! in_array($days, [7, 14, 30], true)) {
            $days = 14;
        }

        $today = Carbon::today();
        $todayStr = $today->toDateString();
        $startDate = $today->copy()->subDays($days - 1)->toDateString();

        $guruStats = AbsensiGuru::query()
            ->whereBetween('tanggal', [$startDate, $todayStr])
            ->selectRaw("SUM(CASE WHEN status IN ('hadir', 'terlambat') THEN 1 ELSE 0 END) AS hadir")
            ->selectRaw('COUNT(*) AS total')
            ->first();

        $santriFilter = function ($query) use ($gender) {
            if ($gender !== 'semua') {
                $query->whereHas('santri', fn ($q) => $q->where('jenis_kelamin', $gender));
            }
        };

        $santriStats = AbsensiSantri::query()
            ->whereBetween('tanggal', [$startDate, $todayStr])
            ->tap($santriFilter)
            ->selectRaw("SUM(CASE WHEN status IN ('hadir', 'terlambat') THEN 1 ELSE 0 END) AS hadir")
            ->selectRaw('COUNT(*) AS total')
            ->first();

        $ibadahStats = PresensiIbadah::query()
            ->whereBetween('tanggal', [$startDate, $todayStr])
            ->tap($santriFilter)
            ->select('jenis_kegiatan')
            ->selectRaw("SUM(CASE WHEN status = 'hadir' THEN 1 ELSE 0 END) AS hadir")
            ->selectRaw('COUNT(*) AS total')
            ->groupBy('jenis_kegiatan')
            ->get()
            ->keyBy('jenis_kegiatan');

        $pct = static function (int $num, int $den): float {
            return $den > 0 ? round(($num / $den) * 100, 1) : 0.0;
        };

        $santriDaily = AbsensiSantri::query()
            ->whereBetween('tanggal', [$startDate, $todayStr])
            ->tap($santriFilter)
            ->selectRaw('DATE(tanggal) AS tgl')
            ->selectRaw("SUM(CASE WHEN status IN ('hadir', 'terlambat') THEN 1 ELSE 0 END) AS hadir")
            ->selectRaw('COUNT(*) AS total')
            ->groupBy('tgl')
            ->get()
            ->keyBy('tgl');

        $guruDaily = AbsensiGuru::query()
            ->whereBetween('tanggal', [$startDate, $todayStr])
            ->selectRaw('DATE(tanggal) AS tgl')
            ->selectRaw("SUM(CASE WHEN status IN ('hadir', 'terlambat') THEN 1 ELSE 0 END) AS hadir")
            ->selectRaw('COUNT(*) AS total')
            ->groupBy('tgl')
            ->get()
            ->keyBy('tgl');

        $ibadahDaily = PresensiIbadah::query()
            ->whereBetween('tanggal', [$startDate, $todayStr])
            ->tap($santriFilter)
            ->selectRaw('DATE(tanggal) AS tgl')
            ->selectRaw("SUM(CASE WHEN jenis_kegiatan = 'Sholat Dhuha' AND status = 'hadir' THEN 1 ELSE 0 END) AS dhuha_hadir")
            ->selectRaw("SUM(CASE WHEN jenis_kegiatan = 'Sholat Dhuha' THEN 1 ELSE 0 END) AS dhuha_total")
            ->selectRaw("SUM(CASE WHEN jenis_kegiatan = 'Sholat Dzuhur' AND status = 'hadir' THEN 1 ELSE 0 END) AS dzuhur_hadir")
            ->selectRaw("SUM(CASE WHEN jenis_kegiatan = 'Sholat Dzuhur' THEN 1 ELSE 0 END) AS dzuhur_total")
            ->groupBy('tgl')
            ->get()
            ->keyBy('tgl');

        $chart = [];
        for ($i = $days - 1; $i >= 0; $i--) {
            $date = $today->copy()->subDays($i);
            $tgl = $date->toDateString();
            $sRow = $santriDaily->get($tgl);
            $gRow = $guruDaily->get($tgl);
            $iRow = $ibadahDaily->get($tgl);

            $chart[] = [
                'tanggal' => $tgl,
                'label' => $date->format('d/m'),
                'santri_pct' => $pct((int) ($sRow->hadir ?? 0), (int) ($sRow->total ?? 0)),
                'guru_pct' => $pct((int) ($gRow->hadir ?? 0), (int) ($gRow->total ?? 0)),
                'dhuha_pct' => $pct((int) ($iRow->dhuha_hadir ?? 0), (int) ($iRow->dhuha_total ?? 0)),
                'dzuhur_pct' => $pct((int) ($iRow->dzuhur_hadir ?? 0), (int) ($iRow->dzuhur_total ?? 0)),
            ];
        }

        $guruTerlambat = AbsensiGuru::query()
            ->whereBetween('tanggal', [$startDate, $todayStr])
            ->where('status', 'terlambat')
            ->select('guru_id')
            ->selectRaw('COUNT(*) AS jumlah_terlambat')
            ->selectRaw('SUM(menit_terlambat) AS total_menit')
            ->groupBy('guru_id')
            ->orderByDesc('jumlah_terlambat')
            ->limit(10)
            ->with('guru:id,nip,nama')
            ->get()
            ->map(fn ($row) => [
                'guru_id' => $row->guru_id,
                'nip' => $row->guru?->nip,
                'nama' => $row->guru?->nama,
                'jumlah_terlambat' => (int) $row->jumlah_terlambat,
                'total_menit' => (int) $row->total_menit,
            ])->values();

        $santriSeringAlfa = AbsensiSantri::query()
            ->whereBetween('tanggal', [$startDate, $todayStr])
            ->where('status', 'alfa')
            ->tap($santriFilter)
            ->select('santri_id')
            ->selectRaw('COUNT(*) AS total_alfa')
            ->groupBy('santri_id')
            ->orderByDesc('total_alfa')
            ->limit(10)
            ->with('santri:id,nis,nama_lengkap,kelas_id,jenis_kelamin', 'santri.kelas:id,nama')
            ->get()
            ->map(fn ($row) => [
                'santri_id' => $row->santri_id,
                'nis' => $row->santri?->nis,
                'nama' => $row->santri?->nama_lengkap,
                'kelas' => $row->santri?->kelas?->nama ?? '-',
                'jenis_kelamin' => $row->santri?->jenis_kelamin,
                'total_alfa' => (int) $row->total_alfa,
            ])->values();

        $santriSeringTerlambat = AbsensiSantri::query()
            ->whereBetween('tanggal', [$startDate, $todayStr])
            ->where('status', 'terlambat')
            ->tap($santriFilter)
            ->select('santri_id')
            ->selectRaw('COUNT(*) AS total_terlambat')
            ->selectRaw('SUM(menit_terlambat) AS total_menit')
            ->groupBy('santri_id')
            ->orderByDesc('total_terlambat')
            ->limit(10)
            ->with('santri:id,nis,nama_lengkap,kelas_id,jenis_kelamin', 'santri.kelas:id,nama')
            ->get()
            ->map(fn ($row) => [
                'santri_id' => $row->santri_id,
                'nis' => $row->santri?->nis,
                'nama' => $row->santri?->nama_lengkap,
                'kelas' => $row->santri?->kelas?->nama ?? '-',
                'jenis_kelamin' => $row->santri?->jenis_kelamin,
                'total_terlambat' => (int) $row->total_terlambat,
                'total_menit' => (int) $row->total_menit,
            ])->values();

        $santriTidakIbadah = PresensiIbadah::query()
            ->whereBetween('tanggal', [$startDate, $todayStr])
            ->where('status', 'tidak_hadir')
            ->tap($santriFilter)
            ->select('santri_id')
            ->selectRaw('COUNT(*) AS total_tidak_hadir')
            ->selectRaw("SUM(CASE WHEN jenis_kegiatan = 'Sholat Dhuha' THEN 1 ELSE 0 END) AS dhuha_absen")
            ->selectRaw("SUM(CASE WHEN jenis_kegiatan = 'Sholat Dzuhur' THEN 1 ELSE 0 END) AS dzuhur_absen")
            ->groupBy('santri_id')
            ->orderByDesc('total_tidak_hadir')
            ->limit(10)
            ->with('santri:id,nis,nama_lengkap,kelas_id,jenis_kelamin', 'santri.kelas:id,nama')
            ->get()
            ->map(fn ($row) => [
                'santri_id' => $row->santri_id,
                'nis' => $row->santri?->nis,
                'nama' => $row->santri?->nama_lengkap,
                'kelas' => $row->santri?->kelas?->nama ?? '-',
                'jenis_kelamin' => $row->santri?->jenis_kelamin,
                'total_tidak_hadir' => (int) $row->total_tidak_hadir,
                'dhuha_absen' => (int) $row->dhuha_absen,
                'dzuhur_absen' => (int) $row->dzuhur_absen,
            ])->values();

        $dhuhaRow = $ibadahStats->get('Sholat Dhuha');
        $dzuhurRow = $ibadahStats->get('Sholat Dzuhur');

        // Pertemuan kelas & jadwal mengajar (semester aktif)
        $activeSemester = Semester::query()
            ->with('tahunAjaran:id,nama')
            ->where('is_active', true)
            ->first() ?? Semester::query()->with('tahunAjaran:id,nama')->latest('id')->first();

        $activeSemesterId = $activeSemester?->id;

        $jadwalAktif = Jadwal::query()
            ->where('is_active', true)
            ->when($activeSemesterId, fn ($q) => $q->where('semester_id', $activeSemesterId))
            ->when($gender !== 'semua', fn ($q) => $q->whereHas('kelas', fn ($kq) => $kq->where('kelompok_gender', $gender)))
            ->with([
                'mataPelajaran:id,kode,nama',
                'guru:id,nip,nama,no_hp',
                'kelas:id,nama,kelompok_gender',
                'pertemuanPelajarans' => fn ($q) => $q
                    ->when($activeSemesterId, fn ($sq) => $sq->where('semester_id', $activeSemesterId))
                    ->with('presensis:id,pertemuan_pelajaran_id,status'),
            ])
            ->orderByRaw("FIELD(hari, 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'ahad')")
            ->orderBy('jam_mulai')
            ->get();

        PertemuanAttendanceService::syncMany($jadwalAktif->flatMap(fn (Jadwal $j) => $j->pertemuanPelajarans));
        $jadwalAktif->load([
            'pertemuanPelajarans' => fn ($q) => $q
                ->when($activeSemesterId, fn ($sq) => $sq->where('semester_id', $activeSemesterId))
                ->with('presensis:id,pertemuan_pelajaran_id,status'),
        ]);

        $jadwalList = $jadwalAktif->map(function (Jadwal $j) {
            $pertemuans = $j->pertemuanPelajarans;
            $terlaksana = $pertemuans->count();
            $target = (int) ($j->target_pertemuan ?: 16);
            $allPres = $pertemuans->flatMap(fn ($p) => $p->presensis);
            $totalPres = $allPres->count();
            $hadirPres = $allPres->whereIn('status', ['hadir', 'terlambat'])->count();

            return [
                'jadwal_id' => $j->id,
                'hari_label' => IndonesianDay::label($j->hari),
                'jam' => substr((string) $j->jam_mulai, 0, 5).'–'.substr((string) $j->jam_selesai, 0, 5),
                'mata_pelajaran' => $j->mataPelajaran?->nama ?? '-',
                'kode_mapel' => $j->mataPelajaran?->kode ?? '-',
                'kelas' => $j->kelas?->nama ?? '-',
                'guru' => $j->guru?->nama ?? '-',
                'guru_no_hp' => $j->guru?->no_hp,
                'terlaksana' => $terlaksana,
                'target_pertemuan' => $target,
                'progres_persen' => $target > 0 ? min(100, round(($terlaksana / $target) * 100, 1)) : 0.0,
                'rata_kehadiran' => $totalPres > 0 ? round(($hadirPres / $totalPres) * 100, 1) : 0.0,
            ];
        })->values();

        $pertemuanTerbaru = PertemuanPelajaran::query()
            ->when($activeSemesterId, fn ($q) => $q->where('semester_id', $activeSemesterId))
            ->when($gender !== 'semua', fn ($q) => $q->whereHas('kelas', fn ($kq) => $kq->where('kelompok_gender', $gender)))
            ->with([
                'mataPelajaran:id,nama',
                'guru:id,nama',
                'kelas:id,nama',
                'jadwal:id,target_pertemuan',
                'presensis:id,pertemuan_pelajaran_id,status',
            ])
            ->orderByDesc('tanggal')
            ->orderByDesc('id')
            ->limit(20)
            ->get()
            ->map(function (PertemuanPelajaran $p) {
                $pres = $p->presensis;

                return [
                    'id' => $p->id,
                    'tanggal' => $p->tanggal->toDateString(),
                    'pertemuan_ke' => $p->pertemuan_ke,
                    'target_pertemuan' => (int) ($p->jadwal?->target_pertemuan ?: 16),
                    'mata_pelajaran' => $p->mataPelajaran?->nama ?? '-',
                    'kelas' => $p->kelas?->nama ?? '-',
                    'guru' => $p->guru?->nama ?? '-',
                    'materi' => $p->materi,
                    'hadir' => $pres->where('status', 'hadir')->count(),
                    'terlambat' => $pres->where('status', 'terlambat')->count(),
                    'izin_sakit' => $pres->whereIn('status', ['sakit', 'izin'])->count(),
                    'alfa' => $pres->where('status', 'alfa')->count(),
                    'status' => $p->status,
                ];
            })->values();

        $totalJadwalAktif = $jadwalList->count();
        $totalPertemuanAktif = $jadwalList->sum('terlaksana');
        $rataProgres = $totalJadwalAktif > 0 ? round((float) $jadwalList->avg('progres_persen'), 1) : 0.0;
        $jadwalWithPres = $jadwalList->filter(fn ($r) => $r['terlaksana'] > 0);
        $rataKehadiranPertemuan = $jadwalWithPres->count() > 0 ? round((float) $jadwalWithPres->avg('rata_kehadiran'), 1) : 0.0;

        return response()->json([
            'data' => [
                'role' => 'kepsek',
                'gender' => $gender,
                'days' => $days,
                'range' => ['start' => $startDate, 'end' => $todayStr],
                'persentase' => [
                    'kehadiran_guru' => $pct((int) ($guruStats->hadir ?? 0), (int) ($guruStats->total ?? 0)),
                    'kehadiran_santri' => $pct((int) ($santriStats->hadir ?? 0), (int) ($santriStats->total ?? 0)),
                    'sholat_dhuha' => $pct((int) ($dhuhaRow->hadir ?? 0), (int) ($dhuhaRow->total ?? 0)),
                    'sholat_dzuhur' => $pct((int) ($dzuhurRow->hadir ?? 0), (int) ($dzuhurRow->total ?? 0)),
                ],
                'izin_guru_menunggu' => PengajuanIzin::query()
                    ->where('pemohon_type', 'guru')
                    ->where('status', 'menunggu')
                    ->count(),
                'chart' => $chart,
                'lists' => [
                    'guru_terlambat' => $guruTerlambat,
                    'santri_sering_alfa' => $santriSeringAlfa,
                    'santri_sering_terlambat' => $santriSeringTerlambat,
                    'santri_tidak_ibadah' => $santriTidakIbadah,
                ],
                'pertemuan' => [
                    'semester_label' => $activeSemester
                        ? trim(ucfirst($activeSemester->nama).' '.($activeSemester->tahunAjaran?->nama ?? ''))
                        : '-',
                    'total_jadwal' => $totalJadwalAktif,
                    'total_pertemuan' => $totalPertemuanAktif,
                    'rata_rata_progres' => $rataProgres,
                    'rata_rata_kehadiran' => $rataKehadiranPertemuan,
                    'jadwal_list' => $jadwalList,
                    'pertemuan_terbaru' => $pertemuanTerbaru,
                ],
                'system' => [
                    'server_time' => now()->toIso8601String(),
                    'timezone' => config('app.timezone'),
                ],
            ],
        ]);
    }

    public function guru(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $guru = $user->guru()->with(['kelasWali:id,kode,nama,tingkat,kelompok_gender,wali_kelas_id', 'mataPelajarans:id,kode,nama'])->first();
        $today = Carbon::today();
        $todayStr = $today->toDateString();
        $hariIni = IndonesianDay::fromCarbon($today);

        if (! $guru) {
            return response()->json([
                'data' => [
                    'role' => 'guru',
                    'linked' => false,
                    'profile' => null,
                    'hari_ini' => $hariIni,
                    'hari_ini_label' => IndonesianDay::label($hariIni),
                    'tanggal' => $todayStr,
                    'kelas_binaan' => [],
                    'jadwal_mengajar_hari_ini' => [],
                    'jadwal_mingguan_count' => 0,
                    'jadwal_ibadah_hari_ini' => [],
                    'absensi_hari_ini' => null,
                    'riwayat_absensi' => [],
                    'pengajuan_izin' => [],
                    'system' => [
                        'server_time' => now()->toIso8601String(),
                        'timezone' => config('app.timezone'),
                    ],
                ],
            ]);
        }

        $assignedIds = $guru->assignedKelasIds();
        $kelasBinaan = Kelas::query()
            ->whereIn('id', $assignedIds)
            ->withCount('santris')
            ->orderBy('nama')
            ->get(['id', 'kode', 'nama', 'tingkat', 'kelompok_gender', 'wali_kelas_id'])
            ->map(fn ($kelas) => [
                'id' => $kelas->id,
                'kode' => $kelas->kode,
                'nama' => $kelas->nama,
                'kelompok_gender' => $kelas->kelompok_gender,
                'is_wali' => $kelas->wali_kelas_id === $guru->id,
                'santris_count' => (int) $kelas->santris_count,
            ])->values();

        $jadwalHariIni = Jadwal::query()
            ->where('guru_id', $guru->id)
            ->where('is_active', true)
            ->where('hari', $hariIni)
            ->with(['mataPelajaran:id,kode,nama', 'kelas:id,kode,nama'])
            ->orderBy('jam_mulai')
            ->get()
            ->map(fn ($j) => [
                'id' => $j->id,
                'mata_pelajaran' => $j->mataPelajaran?->nama,
                'kelas' => $j->kelas?->nama,
                'hari' => $j->hari,
                'jam_mulai' => substr((string) $j->jam_mulai, 0, 5),
                'jam_selesai' => substr((string) $j->jam_selesai, 0, 5),
            ])->values();

        $jadwalIbadah = JadwalIbadah::query()
            ->active()
            ->whereJsonContains('hari', $hariIni)
            ->with('kelas:id,nama')
            ->orderBy('jam_mulai')
            ->get()
            ->map(fn ($ji) => [
                'id' => $ji->id,
                'nama_kegiatan' => $ji->nama_kegiatan,
                'jam_mulai' => substr((string) $ji->jam_mulai, 0, 5),
                'jam_selesai' => substr((string) $ji->jam_selesai, 0, 5),
                'keterangan' => $ji->keterangan,
                'kelas_wajib' => $ji->kelas->pluck('nama')->values(),
            ])->values();

        $absensiHariIni = AbsensiGuru::query()
            ->where('guru_id', $guru->id)
            ->whereDate('tanggal', $todayStr)
            ->first();

        $riwayatAbsensi = AbsensiGuru::query()
            ->where('guru_id', $guru->id)
            ->orderByDesc('tanggal')
            ->limit(7)
            ->get()
            ->map(fn ($a) => [
                'id' => $a->id,
                'tanggal' => $a->tanggal->toDateString(),
                'status' => $a->status,
                'waktu_masuk' => $a->waktu_masuk?->format('H:i'),
                'waktu_pulang' => $a->waktu_pulang?->format('H:i'),
                'menit_terlambat' => (int) $a->menit_terlambat,
                'jarak_masuk_meter' => $a->jarak_masuk_meter,
            ])->values();

        $pengajuanIzins = PengajuanIzin::query()
            ->where('pemohon_type', 'guru')
            ->where('guru_id', $guru->id)
            ->orderByDesc('created_at')
            ->limit(5)
            ->get()
            ->map(fn ($izin) => [
                'id' => $izin->id,
                'jenis_izin' => $izin->jenis_izin,
                'tanggal_mulai' => $izin->tanggal_mulai->toDateString(),
                'tanggal_selesai' => $izin->tanggal_selesai->toDateString(),
                'status' => $izin->status,
                'alasan' => $izin->alasan,
                'catatan_keputusan' => $izin->catatan_keputusan,
            ])->values();

        return response()->json([
            'data' => [
                'role' => 'guru',
                'linked' => true,
                'profile' => [
                    'id' => $guru->id,
                    'nip' => $guru->nip,
                    'nama' => $guru->nama,
                    'jenis_kelamin' => $guru->jenis_kelamin,
                    'spesialisasi_mapel' => $guru->spesialisasi_mapel,
                    'status_kepegawaian' => $guru->status_kepegawaian,
                    'mata_pelajarans' => $guru->mataPelajarans->pluck('nama')->values(),
                ],
                'hari_ini' => $hariIni,
                'hari_ini_label' => IndonesianDay::label($hariIni),
                'tanggal' => $todayStr,
                'kelas_binaan' => $kelasBinaan,
                'jadwal_mengajar_hari_ini' => $jadwalHariIni,
                'jadwal_mingguan_count' => Jadwal::query()->where('guru_id', $guru->id)->where('is_active', true)->count(),
                'jadwal_ibadah_hari_ini' => $jadwalIbadah,
                'absensi_hari_ini' => $absensiHariIni ? [
                    'status' => $absensiHariIni->status,
                    'waktu_masuk' => $absensiHariIni->waktu_masuk?->format('H:i'),
                    'waktu_pulang' => $absensiHariIni->waktu_pulang?->format('H:i'),
                    'menit_terlambat' => (int) $absensiHariIni->menit_terlambat,
                ] : null,
                'riwayat_absensi' => $riwayatAbsensi,
                'pengajuan_izin' => $pengajuanIzins,
                'system' => [
                    'server_time' => now()->toIso8601String(),
                    'timezone' => config('app.timezone'),
                ],
            ],
        ]);
    }

    public function santri(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $santri = $user->santri()->with(['kelas.waliKelas:id,nama', 'activeQrToken'])->first();
        $today = Carbon::today();
        $todayStr = $today->toDateString();
        $monthStart = $today->copy()->startOfMonth()->toDateString();
        $monthEnd = $today->copy()->endOfMonth()->toDateString();

        if (! $santri) {
            return response()->json([
                'data' => [
                    'role' => 'santri',
                    'linked' => false,
                    'profile' => null,
                    'tanggal' => $todayStr,
                    'absensi_hari_ini' => null,
                    'ringkasan_bulan_ini' => [
                        'hadir' => 0, 'terlambat' => 0, 'sakit' => 0, 'izin' => 0, 'alfa' => 0, 'izin_pulang' => 0,
                    ],
                    'ibadah_hari_ini' => ['dhuha' => null, 'dzuhur' => null],
                    'jadwal_ibadah_aktif' => [],
                    'system' => [
                        'server_time' => now()->toIso8601String(),
                        'timezone' => config('app.timezone'),
                    ],
                ],
            ]);
        }

        $todayAbsen = AbsensiSantri::query()
            ->where('santri_id', $santri->id)
            ->whereDate('tanggal', $todayStr)
            ->first();

        $monthlyCounts = AbsensiSantri::query()
            ->where('santri_id', $santri->id)
            ->whereBetween('tanggal', [$monthStart, $monthEnd])
            ->selectRaw("SUM(CASE WHEN status = 'hadir' THEN 1 ELSE 0 END) AS hadir")
            ->selectRaw("SUM(CASE WHEN status = 'terlambat' THEN 1 ELSE 0 END) AS terlambat")
            ->selectRaw("SUM(CASE WHEN status = 'sakit' THEN 1 ELSE 0 END) AS sakit")
            ->selectRaw("SUM(CASE WHEN status = 'izin' THEN 1 ELSE 0 END) AS izin")
            ->selectRaw("SUM(CASE WHEN status = 'alfa' THEN 1 ELSE 0 END) AS alfa")
            ->selectRaw("SUM(CASE WHEN status = 'izin_pulang' THEN 1 ELSE 0 END) AS izin_pulang")
            ->first();

        $ibadahToday = PresensiIbadah::query()
            ->where('santri_id', $santri->id)
            ->whereDate('tanggal', $todayStr)
            ->get()
            ->keyBy('jenis_kegiatan');

        $jadwalIbadahAktif = JadwalIbadah::query()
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
            ])->values();

        $dhuha = $ibadahToday->get('Sholat Dhuha');
        $dzuhur = $ibadahToday->get('Sholat Dzuhur');

        return response()->json([
            'data' => [
                'role' => 'santri',
                'linked' => true,
                'profile' => [
                    'id' => $santri->id,
                    'nis' => $santri->nis,
                    'nama_lengkap' => $santri->nama_lengkap,
                    'jenis_kelamin' => $santri->jenis_kelamin,
                    'kelas' => $santri->kelas?->nama ?? '-',
                    'wali_kelas' => $santri->kelas?->waliKelas?->nama ?? '-',
                    'has_active_qr' => (bool) $santri->activeQrToken,
                ],
                'tanggal' => $todayStr,
                'bulan' => $today->format('Y-m'),
                'absensi_hari_ini' => $todayAbsen ? [
                    'status' => $todayAbsen->status,
                    'waktu_datang' => $todayAbsen->waktu_datang?->format('H:i'),
                    'waktu_pulang' => $todayAbsen->waktu_pulang?->format('H:i'),
                    'menit_terlambat' => (int) $todayAbsen->menit_terlambat,
                ] : null,
                'ringkasan_bulan_ini' => [
                    'hadir' => (int) ($monthlyCounts->hadir ?? 0),
                    'terlambat' => (int) ($monthlyCounts->terlambat ?? 0),
                    'sakit' => (int) ($monthlyCounts->sakit ?? 0),
                    'izin' => (int) ($monthlyCounts->izin ?? 0),
                    'alfa' => (int) ($monthlyCounts->alfa ?? 0),
                    'izin_pulang' => (int) ($monthlyCounts->izin_pulang ?? 0),
                ],
                'ibadah_hari_ini' => [
                    'dhuha' => $dhuha ? [
                        'status' => $dhuha->status,
                        'waktu_presensi' => $dhuha->waktu_presensi?->format('H:i'),
                    ] : null,
                    'dzuhur' => $dzuhur ? [
                        'status' => $dzuhur->status,
                        'waktu_presensi' => $dzuhur->waktu_presensi?->format('H:i'),
                    ] : null,
                ],
                'jadwal_ibadah_aktif' => $jadwalIbadahAktif,
                'system' => [
                    'server_time' => now()->toIso8601String(),
                    'timezone' => config('app.timezone'),
                ],
            ],
        ]);
    }
}
