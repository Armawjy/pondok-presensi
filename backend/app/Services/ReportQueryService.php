<?php

namespace App\Services;

use App\Models\AbsensiGuru;
use App\Models\AbsensiSantri;
use App\Models\PresensiIbadah;
use App\Models\PresensiPertemuan;
use Carbon\Carbon;
use Illuminate\Http\Request;

class ReportQueryService
{
    public const VALID_TYPES = [
        'absensi-guru',
        'absensi-santri',
        'ibadah-dhuha',
        'ibadah-dzuhur',
        'pertemuan-kelas',
    ];

    /**
     * @return array<string, mixed>
     */
    public function build(string $type, Request $request): array
    {
        if (! in_array($type, self::VALID_TYPES, true)) {
            abort(404, 'Jenis laporan tidak valid.');
        }

        $start = (string) $request->query('tanggal_mulai', Carbon::today()->startOfMonth()->toDateString());
        $end = (string) $request->query('tanggal_selesai', Carbon::today()->toDateString());
        if (! preg_match('/^\d{4}-\d{2}-\d{2}$/', $start)) {
            $start = Carbon::today()->startOfMonth()->toDateString();
        }
        if (! preg_match('/^\d{4}-\d{2}-\d{2}$/', $end)) {
            $end = Carbon::today()->toDateString();
        }

        $kelasId = $request->filled('kelas_id') ? (int) $request->query('kelas_id') : null;
        $gender = in_array($request->query('jenis_kelamin'), ['putra', 'putri'], true)
            ? (string) $request->query('jenis_kelamin')
            : null;
        $status = $request->filled('status') ? (string) $request->query('status') : null;

        return match ($type) {
            'absensi-guru' => $this->guruReport($start, $end, $status),
            'absensi-santri' => $this->santriReport($start, $end, $kelasId, $gender, $status),
            'ibadah-dhuha' => $this->ibadahReport('Sholat Dhuha', $start, $end, $kelasId, $gender, $status),
            'ibadah-dzuhur' => $this->ibadahReport('Sholat Dzuhur', $start, $end, $kelasId, $gender, $status),
            'pertemuan-kelas' => $this->pertemuanReport($start, $end, $kelasId, $gender, $status),
        };
    }

    /**
     * @return array<string, mixed>
     */
    private function guruReport(string $start, string $end, ?string $status): array
    {
        $query = AbsensiGuru::query()
            ->with('guru:id,nip,nama,jenis_kelamin')
            ->whereBetween('tanggal', [$start, $end])
            ->when($status, fn ($q) => $q->where('status', $status))
            ->orderByDesc('tanggal')
            ->orderBy('guru_id');

        $records = $query->get();
        $total = $records->count();
        $hadirCount = $records->whereIn('status', ['hadir', 'terlambat'])->count();

        return [
            'type' => 'absensi-guru',
            'title' => 'Laporan Absensi Guru',
            'period' => "{$start} s/d {$end}",
            'filters' => compact('start', 'end', 'status'),
            'columns' => ['Tanggal', 'NIP', 'Nama Guru', 'Gender', 'Masuk', 'Pulang', 'Keterlambatan', 'Jarak (m)', 'Status'],
            'rows' => $records->map(fn (AbsensiGuru $r) => [
                $r->tanggal->toDateString(),
                $r->guru?->nip ?? '-',
                $r->guru?->nama ?? '-',
                ucfirst((string) ($r->guru?->jenis_kelamin ?? '-')),
                $r->waktu_masuk?->format('H:i') ?? '-',
                $r->waktu_pulang?->format('H:i') ?? '-',
                $this->formatKeterlambatan((int) $r->menit_terlambat, (string) $r->status),
                $r->jarak_masuk_meter !== null ? (string) $r->jarak_masuk_meter : '-',
                ucfirst(str_replace('_', ' ', $r->status)),
            ])->values()->all(),
            'summary' => [
                'total' => $total,
                'hadir' => $records->where('status', 'hadir')->count(),
                'terlambat' => $records->where('status', 'terlambat')->count(),
                'izin_sakit' => $records->whereIn('status', ['sakit', 'dinas_luar', 'cuti'])->count(),
                'alfa' => $records->where('status', 'alfa')->count(),
                'persentase_hadir' => $total > 0 ? round(($hadirCount / $total) * 100, 1) : 0.0,
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function santriReport(string $start, string $end, ?int $kelasId, ?string $gender, ?string $status): array
    {
        $query = AbsensiSantri::query()
            ->with(['santri:id,nis,nama_lengkap,jenis_kelamin,kelas_id', 'kelas:id,nama'])
            ->whereBetween('tanggal', [$start, $end])
            ->when($kelasId, fn ($q) => $q->where('kelas_id', $kelasId))
            ->when($gender, fn ($q) => $q->whereHas('santri', fn ($sq) => $sq->where('jenis_kelamin', $gender)))
            ->when($status, fn ($q) => $q->where('status', $status))
            ->orderByDesc('tanggal')
            ->orderBy('kelas_id');

        $records = $query->get();
        $total = $records->count();
        $hadirCount = $records->whereIn('status', ['hadir', 'terlambat'])->count();

        return [
            'type' => 'absensi-santri',
            'title' => 'Laporan Absensi Santri',
            'period' => "{$start} s/d {$end}",
            'filters' => compact('start', 'end', 'kelasId', 'gender', 'status'),
            'columns' => ['Tanggal', 'NIS', 'Nama Santri', 'Gender', 'Kelas', 'Datang', 'Pulang', 'Keterlambatan', 'Status'],
            'rows' => $records->map(fn (AbsensiSantri $r) => [
                $r->tanggal->toDateString(),
                $r->santri?->nis ?? '-',
                $r->santri?->nama_lengkap ?? '-',
                ucfirst((string) ($r->santri?->jenis_kelamin ?? '-')),
                $r->kelas?->nama ?? '-',
                $r->waktu_datang?->format('H:i') ?? '-',
                $r->waktu_pulang?->format('H:i') ?? '-',
                $this->formatKeterlambatan((int) $r->menit_terlambat, (string) $r->status),
                ucfirst(str_replace('_', ' ', $r->status)),
            ])->values()->all(),
            'summary' => [
                'total' => $total,
                'hadir' => $records->where('status', 'hadir')->count(),
                'terlambat' => $records->where('status', 'terlambat')->count(),
                'izin_sakit' => $records->whereIn('status', ['sakit', 'izin', 'izin_pulang'])->count(),
                'alfa' => $records->where('status', 'alfa')->count(),
                'persentase_hadir' => $total > 0 ? round(($hadirCount / $total) * 100, 1) : 0.0,
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function ibadahReport(string $kegiatan, string $start, string $end, ?int $kelasId, ?string $gender, ?string $status): array
    {
        $query = PresensiIbadah::query()
            ->with(['santri:id,nis,nama_lengkap,jenis_kelamin', 'kelas:id,nama', 'guru:id,nama'])
            ->where('jenis_kegiatan', $kegiatan)
            ->whereBetween('tanggal', [$start, $end])
            ->when($kelasId, fn ($q) => $q->where('kelas_id', $kelasId))
            ->when($gender, fn ($q) => $q->whereHas('santri', fn ($sq) => $sq->where('jenis_kelamin', $gender)))
            ->when($status, fn ($q) => $q->where('status', $status))
            ->orderByDesc('tanggal')
            ->orderBy('kelas_id');

        $records = $query->get();
        $total = $records->count();
        $hadirCount = $records->where('status', 'hadir')->count();
        $slug = $kegiatan === 'Sholat Dhuha' ? 'ibadah-dhuha' : 'ibadah-dzuhur';

        return [
            'type' => $slug,
            'title' => "Laporan Kehadiran {$kegiatan}",
            'period' => "{$start} s/d {$end}",
            'filters' => compact('start', 'end', 'kelasId', 'gender', 'status'),
            'columns' => ['Tanggal', 'NIS', 'Nama Santri', 'Gender', 'Kelas', 'Waktu', 'Metode', 'Guru Pencatat', 'Status', 'Keterangan'],
            'rows' => $records->map(fn (PresensiIbadah $r) => [
                $r->tanggal->toDateString(),
                $r->santri?->nis ?? '-',
                $r->santri?->nama_lengkap ?? '-',
                ucfirst((string) ($r->santri?->jenis_kelamin ?? '-')),
                $r->kelas?->nama ?? '-',
                $r->waktu_presensi?->format('H:i') ?? '-',
                strtoupper($r->metode_presensi),
                $r->guru?->nama ?? '-',
                $r->status === 'hadir' ? 'Hadir' : 'Tidak Hadir',
                $r->keterangan ?: '-',
            ])->values()->all(),
            'summary' => [
                'total' => $total,
                'hadir' => $hadirCount,
                'tidak_hadir' => $records->where('status', 'tidak_hadir')->count(),
                'persentase_hadir' => $total > 0 ? round(($hadirCount / $total) * 100, 1) : 0.0,
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function pertemuanReport(string $start, string $end, ?int $kelasId, ?string $gender, ?string $status): array
    {
        $query = PresensiPertemuan::query()
            ->with([
                'pertemuan.mataPelajaran:id,nama',
                'pertemuan.kelas:id,nama',
                'pertemuan.guru:id,nama',
                'pertemuan.semester:id,nama',
                'santri:id,nis,nama_lengkap,jenis_kelamin',
            ])
            ->whereHas('pertemuan', function ($q) use ($start, $end, $kelasId) {
                $q->whereBetween('tanggal', [$start, $end])
                    ->when($kelasId, fn ($sq) => $sq->where('kelas_id', $kelasId));
            })
            ->when($gender, fn ($q) => $q->whereHas('santri', fn ($sq) => $sq->where('jenis_kelamin', $gender)))
            ->when($status, fn ($q) => $q->where('status', $status))
            ->orderByDesc('id');

        $records = $query->get();
        $total = $records->count();
        $hadirCount = $records->whereIn('status', ['hadir', 'terlambat'])->count();

        return [
            'type' => 'pertemuan-kelas',
            'title' => 'Laporan Kehadiran Pertemuan Kelas',
            'period' => "{$start} s/d {$end}",
            'filters' => compact('start', 'end', 'kelasId', 'gender', 'status'),
            'columns' => ['Tanggal', 'Semester', 'Pert. Ke', 'Mata Pelajaran', 'Kelas', 'Guru', 'NIS', 'Nama Santri', 'Status'],
            'rows' => $records->map(fn (PresensiPertemuan $r) => [
                $r->pertemuan?->tanggal?->toDateString() ?? '-',
                $r->pertemuan?->semester?->nama ?? '-',
                $r->pertemuan ? 'Ke-'.$r->pertemuan->pertemuan_ke : '-',
                $r->pertemuan?->mataPelajaran?->nama ?? '-',
                $r->pertemuan?->kelas?->nama ?? '-',
                $r->pertemuan?->guru?->nama ?? '-',
                $r->santri?->nis ?? '-',
                $r->santri?->nama_lengkap ?? '-',
                ucfirst(str_replace('_', ' ', $r->status)),
            ])->values()->all(),
            'summary' => [
                'total' => $total,
                'hadir' => $records->where('status', 'hadir')->count(),
                'terlambat' => $records->where('status', 'terlambat')->count(),
                'izin_sakit' => $records->whereIn('status', ['sakit', 'izin'])->count(),
                'alfa' => $records->where('status', 'alfa')->count(),
                'persentase_hadir' => $total > 0 ? round(($hadirCount / $total) * 100, 1) : 0.0,
            ],
        ];
    }

    private function formatKeterlambatan(int $menit, string $status): string
    {
        if (! in_array($status, ['hadir', 'terlambat'], true)) {
            return '-';
        }

        if ($menit <= 0) {
            return 'Tepat Waktu';
        }

        if ($menit < 60) {
            return "{$menit} menit";
        }

        $jam = intdiv($menit, 60);
        $sisa = $menit % 60;

        return $sisa > 0 ? "{$jam} jam {$sisa} menit" : "{$jam} jam";
    }
}
