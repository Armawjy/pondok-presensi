<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\V1\Guru\PertemuanController;
use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Guru;
use App\Models\Jadwal;
use App\Models\Kelas;
use App\Models\PertemuanPelajaran;
use App\Models\Semester;
use App\Services\PertemuanAttendanceService;
use App\Support\IndonesianDay;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PertemuanMonitoringController extends Controller
{
    public function index(Request $request): JsonResponse
    {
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

        $kelasId = $request->filled('kelas_id') ? (int) $request->query('kelas_id') : null;
        $guruId = $request->filled('guru_id') ? (int) $request->query('guru_id') : null;
        $search = trim((string) $request->query('search', ''));

        $jadwals = Jadwal::query()
            ->where('is_active', true)
            ->when($selectedSemesterId, fn ($q) => $q->where('semester_id', $selectedSemesterId))
            ->when($kelasId, fn ($q) => $q->where('kelas_id', $kelasId))
            ->when($guruId, fn ($q) => $q->where('guru_id', $guruId))
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sq) use ($search) {
                    $sq->whereHas('mataPelajaran', fn ($mq) => $mq->where('nama', 'like', "%{$search}%"))
                        ->orWhereHas('guru', fn ($gq) => $gq->where('nama', 'like', "%{$search}%"))
                        ->orWhereHas('kelas', fn ($kq) => $kq->where('nama', 'like', "%{$search}%"));
                });
            })
            ->with([
                'mataPelajaran:id,kode,nama',
                'guru:id,nip,nama,no_hp',
                'kelas:id,nama',
                'semester:id,nama',
                'tahunAjaran:id,nama',
                'pertemuanPelajarans' => fn ($q) => $q
                    ->when($selectedSemesterId, fn ($sq) => $sq->where('semester_id', $selectedSemesterId))
                    ->with('presensis:id,pertemuan_pelajaran_id,status'),
            ])
            ->orderByRaw("FIELD(hari, 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'ahad')")
            ->orderBy('jam_mulai')
            ->get();

        PertemuanAttendanceService::syncMany($jadwals->flatMap(fn (Jadwal $j) => $j->pertemuanPelajarans));
        $jadwals->load([
            'pertemuanPelajarans' => fn ($q) => $q
                ->when($selectedSemesterId, fn ($sq) => $sq->where('semester_id', $selectedSemesterId))
                ->with('presensis:id,pertemuan_pelajaran_id,status'),
        ]);

        $rekapJadwal = $jadwals->map(function (Jadwal $j) {
            $pertemuans = $j->pertemuanPelajarans;
            $terlaksana = $pertemuans->count();
            $target = (int) ($j->target_pertemuan ?: 16);

            $allPres = $pertemuans->flatMap(fn ($p) => $p->presensis);
            $totalPres = $allPres->count();
            $hadirPres = $allPres->whereIn('status', ['hadir', 'terlambat'])->count();

            return [
                'jadwal_id' => $j->id,
                'mata_pelajaran' => $j->mataPelajaran?->nama ?? '-',
                'kode_mapel' => $j->mataPelajaran?->kode ?? '-',
                'guru' => $j->guru?->nama ?? '-',
                'guru_nip' => $j->guru?->nip,
                'guru_no_hp' => $j->guru?->no_hp,
                'kelas' => $j->kelas?->nama ?? '-',
                'hari_label' => IndonesianDay::label($j->hari),
                'jam' => substr((string) $j->jam_mulai, 0, 5).'–'.substr((string) $j->jam_selesai, 0, 5),
                'terlaksana' => $terlaksana,
                'target_pertemuan' => $target,
                'progres_persen' => $target > 0 ? min(100, round(($terlaksana / $target) * 100, 1)) : 0.0,
                'rata_kehadiran' => $totalPres > 0 ? round(($hadirPres / $totalPres) * 100, 1) : 0.0,
            ];
        })->values();

        $riwayat = PertemuanPelajaran::query()
            ->when($selectedSemesterId, fn ($q) => $q->where('semester_id', $selectedSemesterId))
            ->when($kelasId, fn ($q) => $q->where('kelas_id', $kelasId))
            ->when($guruId, fn ($q) => $q->where('guru_id', $guruId))
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sq) use ($search) {
                    $sq->where('materi', 'like', "%{$search}%")
                        ->orWhereHas('mataPelajaran', fn ($mq) => $mq->where('nama', 'like', "%{$search}%"))
                        ->orWhereHas('guru', fn ($gq) => $gq->where('nama', 'like', "%{$search}%"))
                        ->orWhereHas('kelas', fn ($kq) => $kq->where('nama', 'like', "%{$search}%"));
                });
            })
            ->with([
                'mataPelajaran:id,nama',
                'guru:id,nama',
                'kelas:id,nama',
                'semester:id,nama',
                'jadwal:id,target_pertemuan',
                'presensis:id,pertemuan_pelajaran_id,status',
            ])
            ->orderByDesc('tanggal')
            ->orderByDesc('id')
            ->limit(100)
            ->get();

        PertemuanAttendanceService::syncMany($riwayat);
        $riwayat->load('presensis:id,pertemuan_pelajaran_id,status');

        $riwayat = $riwayat
            ->map(function (PertemuanPelajaran $p) {
                $pres = $p->presensis;

                return [
                    'id' => $p->id,
                    'tanggal' => $p->tanggal->toDateString(),
                    'pertemuan_ke' => $p->pertemuan_ke,
                    'target_pertemuan' => (int) ($p->jadwal?->target_pertemuan ?: 16),
                    'mata_pelajaran' => $p->mataPelajaran?->nama ?? '-',
                    'guru' => $p->guru?->nama ?? '-',
                    'kelas' => $p->kelas?->nama ?? '-',
                    'semester' => $p->semester?->nama ?? '-',
                    'materi' => $p->materi,
                    'status' => $p->status,
                    'jam_mulai_aktual' => $p->jam_mulai_aktual ? substr((string) $p->jam_mulai_aktual, 0, 5) : null,
                    'jam_selesai_aktual' => $p->jam_selesai_aktual ? substr((string) $p->jam_selesai_aktual, 0, 5) : null,
                    'rekap' => [
                        'hadir' => $pres->where('status', 'hadir')->count(),
                        'terlambat' => $pres->where('status', 'terlambat')->count(),
                        'sakit' => $pres->where('status', 'sakit')->count(),
                        'izin' => $pres->where('status', 'izin')->count(),
                        'alfa' => $pres->where('status', 'alfa')->count(),
                        'total_tercatat' => $pres->count(),
                    ],
                ];
            })->values();

        $totalJadwal = $rekapJadwal->count();
        $totalPertemuan = $rekapJadwal->sum('terlaksana');
        $rataProgres = $totalJadwal > 0 ? round((float) $rekapJadwal->avg('progres_persen'), 1) : 0.0;
        $jadwalWithPres = $rekapJadwal->filter(fn ($r) => $r['terlaksana'] > 0);
        $rataKehadiran = $jadwalWithPres->count() > 0 ? round((float) $jadwalWithPres->avg('rata_kehadiran'), 1) : 0.0;

        return response()->json([
            'data' => [
                'selected_semester_id' => $selectedSemesterId,
                'lookups' => [
                    'semesters' => $semesters->map(fn (Semester $s) => [
                        'id' => $s->id,
                        'nama' => $s->nama,
                        'tahun_ajaran' => $s->tahunAjaran?->nama ?? '-',
                        'is_active' => (bool) $s->is_active,
                        'label' => trim($s->nama.' '.($s->tahunAjaran?->nama ?? '')),
                    ])->values(),
                    'kelas' => Kelas::query()->where('is_active', true)->orderBy('nama')->get(['id', 'nama']),
                    'gurus' => Guru::query()->where('is_active', true)->orderBy('nama')->get(['id', 'nama']),
                ],
                'summary' => [
                    'total_jadwal' => $totalJadwal,
                    'total_pertemuan' => $totalPertemuan,
                    'rata_rata_progres' => $rataProgres,
                    'rata_rata_kehadiran' => $rataKehadiran,
                ],
                'rekap_jadwal' => $rekapJadwal,
                'riwayat_pertemuan' => $riwayat,
            ],
        ]);
    }

    public function show(PertemuanPelajaran $pertemuan): JsonResponse
    {
        return response()->json([
            'data' => PertemuanController::formatDetail($pertemuan),
        ]);
    }

    public function updateTarget(Request $request, Jadwal $jadwal): JsonResponse
    {
        $validated = $request->validate([
            'target_pertemuan' => ['required', 'integer', 'min:1', 'max:64'],
        ]);

        $jadwal->update(['target_pertemuan' => (int) $validated['target_pertemuan']]);
        ActivityLog::record(
            'jadwal.target_pertemuan.updated',
            "Mengubah target pertemuan jadwal ID #{$jadwal->id} menjadi {$validated['target_pertemuan']} pertemuan.",
            $jadwal,
        );

        return response()->json([
            'message' => "Target pertemuan berhasil diubah menjadi {$validated['target_pertemuan']} pertemuan.",
            'data' => [
                'jadwal_id' => $jadwal->id,
                'target_pertemuan' => (int) $jadwal->target_pertemuan,
            ],
        ]);
    }

    public function destroy(PertemuanPelajaran $pertemuan): JsonResponse
    {
        $label = "Pertemuan ke-{$pertemuan->pertemuan_ke} (#{$pertemuan->id})";
        $pertemuan->delete();
        ActivityLog::record('pertemuan.deleted', "Menghapus {$label}.", $pertemuan);

        return response()->json([
            'message' => 'Data pertemuan berhasil dihapus.',
        ]);
    }
}
