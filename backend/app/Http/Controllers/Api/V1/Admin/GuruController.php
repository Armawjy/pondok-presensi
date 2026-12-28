<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Guru;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class GuruController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->query('per_page', 15), 1), 50);

        $query = Guru::query()
            ->with(['user:id,email,username,is_active', 'mataPelajarans:id,kode,nama', 'kelasWali:id,nama,wali_kelas_id']);

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('nip', 'like', "%{$search}%")
                    ->orWhere('nama', 'like', "%{$search}%")
                    ->orWhere('spesialisasi_mapel', 'like', "%{$search}%");
            });
        }

        if ($gender = $request->query('jenis_kelamin')) {
            if (in_array($gender, ['putra', 'putri'], true)) {
                $query->where('jenis_kelamin', $gender);
            }
        }

        if ($status = $request->query('status_kepegawaian')) {
            if (in_array($status, ['tetap', 'honorer', 'kontrak', 'pengabdian'], true)) {
                $query->where('status_kepegawaian', $status);
            }
        }

        if ($request->filled('is_active')) {
            $query->where('is_active', filter_var($request->query('is_active'), FILTER_VALIDATE_BOOLEAN));
        }

        $paginated = $query->orderBy('nama')->paginate($perPage);

        return response()->json([
            'data' => $paginated->getCollection()->map(fn (Guru $g) => $this->format($g))->values(),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
        ]);
    }

    public function show(Guru $guru): JsonResponse
    {
        $guru->load(['user:id,email,username,is_active', 'mataPelajarans:id,kode,nama', 'kelasWali:id,nama,wali_kelas_id']);

        return response()->json(['data' => $this->format($guru)]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nip' => ['required', 'string', 'max:30', Rule::unique('gurus', 'nip')],
            'nama' => ['required', 'string', 'max:150'],
            'jenis_kelamin' => ['required', Rule::in(['putra', 'putri'])],
            'spesialisasi_mapel' => ['nullable', 'string', 'max:150'],
            'no_hp' => ['nullable', 'string', 'max:25'],
            'status_kepegawaian' => ['required', Rule::in(['tetap', 'honorer', 'kontrak', 'pengabdian'])],
            'is_active' => ['sometimes', 'boolean'],
            'mata_pelajaran_ids' => ['sometimes', 'array'],
            'mata_pelajaran_ids.*' => ['integer', 'exists:mata_pelajarans,id'],
            'foto' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);

        $guru = DB::transaction(function () use ($request, $validated) {
            $fotoPath = $request->hasFile('foto')
                ? $request->file('foto')->store('photos/gurus', 'local')
                : null;

            $guru = Guru::query()->create([
                'nip' => $validated['nip'],
                'nama' => $validated['nama'],
                'jenis_kelamin' => $validated['jenis_kelamin'],
                'spesialisasi_mapel' => $validated['spesialisasi_mapel'] ?? null,
                'no_hp' => $validated['no_hp'] ?? null,
                'status_kepegawaian' => $validated['status_kepegawaian'],
                'foto' => $fotoPath,
                'is_active' => $validated['is_active'] ?? true,
            ]);

            if (array_key_exists('mata_pelajaran_ids', $validated)) {
                $guru->mataPelajarans()->sync($validated['mata_pelajaran_ids']);
            }

            ActivityLog::record(
                'guru.created',
                "Menambahkan guru baru: {$guru->nama} ({$guru->nip}).",
                $guru,
                null,
                $guru->only(['nip', 'nama', 'jenis_kelamin', 'status_kepegawaian']),
            );

            return $guru;
        });

        $guru->load(['user:id,email,username,is_active', 'mataPelajarans:id,kode,nama', 'kelasWali:id,nama,wali_kelas_id']);

        return response()->json([
            'message' => 'Data guru berhasil ditambahkan.',
            'data' => $this->format($guru),
        ], 201);
    }

    public function update(Request $request, Guru $guru): JsonResponse
    {
        $validated = $request->validate([
            'nip' => ['required', 'string', 'max:30', Rule::unique('gurus', 'nip')->ignore($guru->id)],
            'nama' => ['required', 'string', 'max:150'],
            'jenis_kelamin' => ['required', Rule::in(['putra', 'putri'])],
            'spesialisasi_mapel' => ['nullable', 'string', 'max:150'],
            'no_hp' => ['nullable', 'string', 'max:25'],
            'status_kepegawaian' => ['required', Rule::in(['tetap', 'honorer', 'kontrak', 'pengabdian'])],
            'is_active' => ['sometimes', 'boolean'],
            'mata_pelajaran_ids' => ['sometimes', 'array'],
            'mata_pelajaran_ids.*' => ['integer', 'exists:mata_pelajarans,id'],
            'foto' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);

        $old = $guru->only(['nip', 'nama', 'jenis_kelamin', 'spesialisasi_mapel', 'status_kepegawaian', 'is_active']);

        DB::transaction(function () use ($request, $guru, $validated, $old) {
            $updateData = [
                'nip' => $validated['nip'],
                'nama' => $validated['nama'],
                'jenis_kelamin' => $validated['jenis_kelamin'],
                'spesialisasi_mapel' => $validated['spesialisasi_mapel'] ?? null,
                'no_hp' => $validated['no_hp'] ?? null,
                'status_kepegawaian' => $validated['status_kepegawaian'],
                'is_active' => $validated['is_active'] ?? $guru->is_active,
            ];

            if ($request->hasFile('foto')) {
                if ($guru->foto && Storage::disk('local')->exists($guru->foto)) {
                    Storage::disk('local')->delete($guru->foto);
                }
                $updateData['foto'] = $request->file('foto')->store('photos/gurus', 'local');
            }

            $guru->update($updateData);

            if (array_key_exists('mata_pelajaran_ids', $validated)) {
                $guru->mataPelajarans()->sync($validated['mata_pelajaran_ids']);
            }

            ActivityLog::record(
                'guru.updated',
                "Memperbarui data guru: {$guru->nama} ({$guru->nip}).",
                $guru,
                $old,
                $guru->only(['nip', 'nama', 'jenis_kelamin', 'spesialisasi_mapel', 'status_kepegawaian', 'is_active']),
            );
        });

        $guru->load(['user:id,email,username,is_active', 'mataPelajarans:id,kode,nama', 'kelasWali:id,nama,wali_kelas_id']);

        return response()->json([
            'message' => 'Data guru berhasil diperbarui.',
            'data' => $this->format($guru),
        ]);
    }

    public function destroy(Guru $guru): JsonResponse
    {
        if ($guru->jadwals()->where('is_active', true)->exists()) {
            return response()->json([
                'message' => 'Guru masih memiliki jadwal mengajar aktif. Nonaktifkan atau pindahkan jadwal terlebih dahulu.',
            ], 422);
        }

        $guru->delete();

        ActivityLog::record(
            'guru.deleted',
            "Menghapus (soft delete) guru: {$guru->nama} ({$guru->nip}).",
            $guru,
        );

        return response()->json([
            'message' => 'Data guru berhasil dihapus.',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function format(Guru $guru): array
    {
        return [
            'id' => $guru->id,
            'nip' => $guru->nip,
            'nama' => $guru->nama,
            'jenis_kelamin' => $guru->jenis_kelamin,
            'spesialisasi_mapel' => $guru->spesialisasi_mapel,
            'no_hp' => $guru->no_hp,
            'status_kepegawaian' => $guru->status_kepegawaian,
            'foto_url' => $guru->foto ? "/api/v1/media/gurus/{$guru->id}/photo" : null,
            'is_active' => (bool) $guru->is_active,
            'user' => $guru->user,
            'mata_pelajarans' => $guru->mataPelajarans->map(fn ($m) => ['id' => $m->id, 'kode' => $m->kode, 'nama' => $m->nama])->values(),
            'kelas_wali' => $guru->kelasWali->pluck('nama')->values(),
        ];
    }
}
