<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Kelas;
use App\Models\Santri;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class KelasController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Kelas::query()
            ->with(['waliKelas:id,nip,nama', 'tahunAjaran:id,nama'])
            ->withCount('santris');

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('kode', 'like', "%{$search}%")
                    ->orWhere('nama', 'like', "%{$search}%");
            });
        }

        if ($gender = $request->query('kelompok_gender')) {
            if (in_array($gender, ['putra', 'putri'], true)) {
                $query->where('kelompok_gender', $gender);
            }
        }

        if ($request->filled('tahun_ajaran_id')) {
            $query->where('tahun_ajaran_id', (int) $request->query('tahun_ajaran_id'));
        }

        if ($request->filled('is_active')) {
            $query->where('is_active', filter_var($request->query('is_active'), FILTER_VALIDATE_BOOLEAN));
        }

        $items = $query->orderBy('nama')->get();

        return response()->json([
            'data' => $items->map(fn (Kelas $k) => [
                'id' => $k->id,
                'kode' => $k->kode,
                'nama' => $k->nama,
                'tingkat' => $k->tingkat,
                'kelompok_gender' => $k->kelompok_gender,
                'wali_kelas_id' => $k->wali_kelas_id,
                'wali_kelas' => $k->waliKelas,
                'tahun_ajaran_id' => $k->tahun_ajaran_id,
                'tahun_ajaran' => $k->tahunAjaran,
                'is_active' => (bool) $k->is_active,
                'santris_count' => (int) $k->santris_count,
            ])->values(),
        ]);
    }

    public function show(Kelas $kelas): JsonResponse
    {
        $kelas->load([
            'waliKelas:id,nip,nama',
            'tahunAjaran:id,nama',
            'santris:id,kelas_id,nis,nama_lengkap,jenis_kelamin,status_aktif',
        ]);

        return response()->json(['data' => $kelas]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'kode' => ['required', 'string', 'max:30', Rule::unique('kelas', 'kode')],
            'nama' => ['required', 'string', 'max:100'],
            'tingkat' => ['nullable', 'string', 'max:30'],
            'kelompok_gender' => ['required', Rule::in(['putra', 'putri'])],
            'wali_kelas_id' => ['nullable', 'integer', 'exists:gurus,id'],
            'tahun_ajaran_id' => ['nullable', 'integer', 'exists:tahun_ajarans,id'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $kelas = Kelas::query()->create([
            'kode' => $validated['kode'],
            'nama' => $validated['nama'],
            'tingkat' => $validated['tingkat'] ?? null,
            'kelompok_gender' => $validated['kelompok_gender'],
            'wali_kelas_id' => $validated['wali_kelas_id'] ?? null,
            'tahun_ajaran_id' => $validated['tahun_ajaran_id'] ?? null,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        ActivityLog::record(
            'kelas.created',
            "Menambahkan kelas baru: {$kelas->nama} ({$kelas->kode}).",
            $kelas,
            null,
            $kelas->only(['kode', 'nama', 'kelompok_gender', 'wali_kelas_id']),
        );

        $kelas->load(['waliKelas:id,nip,nama', 'tahunAjaran:id,nama'])->loadCount('santris');

        return response()->json([
            'message' => 'Data kelas berhasil ditambahkan.',
            'data' => $kelas,
        ], 201);
    }

    public function update(Request $request, Kelas $kelas): JsonResponse
    {
        $validated = $request->validate([
            'kode' => ['required', 'string', 'max:30', Rule::unique('kelas', 'kode')->ignore($kelas->id)],
            'nama' => ['required', 'string', 'max:100'],
            'tingkat' => ['nullable', 'string', 'max:30'],
            'kelompok_gender' => ['required', Rule::in(['putra', 'putri'])],
            'wali_kelas_id' => ['nullable', 'integer', 'exists:gurus,id'],
            'tahun_ajaran_id' => ['nullable', 'integer', 'exists:tahun_ajarans,id'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if ($validated['kelompok_gender'] !== $kelas->kelompok_gender) {
            $mismatch = $kelas->santris()->where('jenis_kelamin', '!=', $validated['kelompok_gender'])->exists();
            if ($mismatch) {
                return response()->json([
                    'message' => 'Tidak dapat mengubah kelompok gender kelas karena masih ada santri berbeda jenis kelamin di kelas ini.',
                ], 422);
            }
        }

        $old = $kelas->only(['kode', 'nama', 'kelompok_gender', 'wali_kelas_id', 'is_active']);
        $kelas->update($validated);

        ActivityLog::record(
            'kelas.updated',
            "Memperbarui kelas: {$kelas->nama} ({$kelas->kode}).",
            $kelas,
            $old,
            $kelas->only(['kode', 'nama', 'kelompok_gender', 'wali_kelas_id', 'is_active']),
        );

        $kelas->load(['waliKelas:id,nip,nama', 'tahunAjaran:id,nama'])->loadCount('santris');

        return response()->json([
            'message' => 'Data kelas berhasil diperbarui.',
            'data' => $kelas,
        ]);
    }

    public function destroy(Kelas $kelas): JsonResponse
    {
        $kelas->delete();

        ActivityLog::record(
            'kelas.deleted',
            "Menghapus (soft delete) kelas: {$kelas->nama} ({$kelas->kode}).",
            $kelas,
        );

        return response()->json([
            'message' => 'Data kelas berhasil dihapus.',
        ]);
    }

    public function assignSantris(Request $request, Kelas $kelas): JsonResponse
    {
        $validated = $request->validate([
            'santri_ids' => ['required', 'array', 'min:1'],
            'santri_ids.*' => ['integer', 'exists:santris,id'],
        ]);

        $santris = Santri::query()->whereIn('id', $validated['santri_ids'])->get();
        $invalid = $santris->first(fn (Santri $s) => $s->jenis_kelamin !== $kelas->kelompok_gender);

        if ($invalid) {
            return response()->json([
                'message' => "Santri {$invalid->nama_lengkap} ({$invalid->jenis_kelamin}) tidak sesuai dengan kelas {$kelas->nama} ({$kelas->kelompok_gender}).",
            ], 422);
        }

        DB::transaction(function () use ($kelas, $validated) {
            Santri::query()
                ->whereIn('id', $validated['santri_ids'])
                ->update(['kelas_id' => $kelas->id]);

            ActivityLog::record(
                'kelas.santris_assigned',
                'Menempatkan '.count($validated['santri_ids'])." santri ke kelas {$kelas->nama}.",
                $kelas,
                null,
                ['santri_ids' => $validated['santri_ids']],
            );
        });

        return response()->json([
            'message' => count($validated['santri_ids'])." santri berhasil ditempatkan ke kelas {$kelas->nama}.",
        ]);
    }
}
