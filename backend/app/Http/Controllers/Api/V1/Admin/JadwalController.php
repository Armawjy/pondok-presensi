<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Jadwal;
use App\Support\IndonesianDay;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class JadwalController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->query('per_page', 20), 1), 50);

        $query = Jadwal::query()
            ->with([
                'mataPelajaran:id,kode,nama',
                'guru:id,nip,nama,no_hp',
                'kelas:id,kode,nama,kelompok_gender',
                'tahunAjaran:id,nama',
                'semester:id,nama',
            ]);

        if ($request->filled('kelas_id')) {
            $query->where('kelas_id', (int) $request->query('kelas_id'));
        }
        if ($request->filled('guru_id')) {
            $query->where('guru_id', (int) $request->query('guru_id'));
        }
        if ($hari = $request->query('hari')) {
            if (in_array($hari, IndonesianDay::VALID_DAYS, true)) {
                $query->where('hari', $hari);
            }
        }
        if ($request->filled('tahun_ajaran_id')) {
            $query->where('tahun_ajaran_id', (int) $request->query('tahun_ajaran_id'));
        }
        if ($request->filled('semester_id')) {
            $query->where('semester_id', (int) $request->query('semester_id'));
        }
        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('hari', 'like', "%{$search}%")
                    ->orWhereHas('mataPelajaran', fn ($mq) => $mq->where('nama', 'like', "%{$search}%")->orWhere('kode', 'like', "%{$search}%"))
                    ->orWhereHas('guru', fn ($gq) => $gq->where('nama', 'like', "%{$search}%"))
                    ->orWhereHas('kelas', fn ($kq) => $kq->where('nama', 'like', "%{$search}%"));
            });
        }

        $paginated = $query
            ->orderByRaw("FIELD(hari, 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'ahad')")
            ->orderBy('jam_mulai')
            ->paginate($perPage);

        return response()->json([
            'data' => $paginated->getCollection()->map(fn (Jadwal $j) => $this->format($j))->values(),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'mata_pelajaran_id' => ['required', 'integer', 'exists:mata_pelajarans,id'],
            'guru_id' => ['required', 'integer', 'exists:gurus,id'],
            'kelas_id' => ['required', 'integer', 'exists:kelas,id'],
            'tahun_ajaran_id' => ['required', 'integer', 'exists:tahun_ajarans,id'],
            'semester_id' => ['required', 'integer', 'exists:semesters,id'],
            'hari' => ['required', Rule::in(IndonesianDay::VALID_DAYS)],
            'jam_mulai' => ['required', 'date_format:H:i'],
            'jam_selesai' => ['required', 'date_format:H:i', 'after:jam_mulai'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $jadwal = Jadwal::query()->create([
            ...$validated,
            'jam_mulai' => $validated['jam_mulai'].':00',
            'jam_selesai' => $validated['jam_selesai'].':00',
            'is_active' => $validated['is_active'] ?? true,
        ]);

        $jadwal->load(['mataPelajaran:id,kode,nama', 'guru:id,nip,nama,no_hp', 'kelas:id,kode,nama,kelompok_gender', 'tahunAjaran:id,nama', 'semester:id,nama']);
        ActivityLog::record('jadwal.created', "Menambahkan jadwal {$jadwal->mataPelajaran?->nama} di {$jadwal->kelas?->nama} ({$jadwal->hari}).", $jadwal);

        return response()->json([
            'message' => 'Jadwal pelajaran berhasil ditambahkan.',
            'data' => $this->format($jadwal),
        ], 201);
    }

    public function update(Request $request, Jadwal $jadwal): JsonResponse
    {
        $validated = $request->validate([
            'mata_pelajaran_id' => ['required', 'integer', 'exists:mata_pelajarans,id'],
            'guru_id' => ['required', 'integer', 'exists:gurus,id'],
            'kelas_id' => ['required', 'integer', 'exists:kelas,id'],
            'tahun_ajaran_id' => ['required', 'integer', 'exists:tahun_ajarans,id'],
            'semester_id' => ['required', 'integer', 'exists:semesters,id'],
            'hari' => ['required', Rule::in(IndonesianDay::VALID_DAYS)],
            'jam_mulai' => ['required', 'date_format:H:i'],
            'jam_selesai' => ['required', 'date_format:H:i', 'after:jam_mulai'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $jadwal->update([
            ...$validated,
            'jam_mulai' => $validated['jam_mulai'].':00',
            'jam_selesai' => $validated['jam_selesai'].':00',
            'is_active' => $validated['is_active'] ?? $jadwal->is_active,
        ]);

        $jadwal->load(['mataPelajaran:id,kode,nama', 'guru:id,nip,nama,no_hp', 'kelas:id,kode,nama,kelompok_gender', 'tahunAjaran:id,nama', 'semester:id,nama']);
        ActivityLog::record('jadwal.updated', "Memperbarui jadwal {$jadwal->mataPelajaran?->nama} di {$jadwal->kelas?->nama}.", $jadwal);

        return response()->json([
            'message' => 'Jadwal pelajaran berhasil diperbarui.',
            'data' => $this->format($jadwal),
        ]);
    }

    public function destroy(Jadwal $jadwal): JsonResponse
    {
        $jadwal->delete();
        ActivityLog::record('jadwal.deleted', "Menghapus jadwal ID #{$jadwal->id}.", $jadwal);

        return response()->json([
            'message' => 'Jadwal pelajaran berhasil dihapus.',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function format(Jadwal $j): array
    {
        return [
            'id' => $j->id,
            'mata_pelajaran_id' => $j->mata_pelajaran_id,
            'mata_pelajaran' => $j->mataPelajaran,
            'guru_id' => $j->guru_id,
            'guru' => $j->guru,
            'kelas_id' => $j->kelas_id,
            'kelas' => $j->kelas,
            'tahun_ajaran_id' => $j->tahun_ajaran_id,
            'tahun_ajaran' => $j->tahunAjaran,
            'semester_id' => $j->semester_id,
            'semester' => $j->semester,
            'hari' => $j->hari,
            'hari_label' => IndonesianDay::label($j->hari),
            'jam_mulai' => substr((string) $j->jam_mulai, 0, 5),
            'jam_selesai' => substr((string) $j->jam_selesai, 0, 5),
            'is_active' => (bool) $j->is_active,
        ];
    }
}
