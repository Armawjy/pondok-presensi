<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\MataPelajaran;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class MataPelajaranController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = MataPelajaran::query()->withCount(['gurus', 'jadwals']);

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('kode', 'like', "%{$search}%")
                    ->orWhere('nama', 'like', "%{$search}%");
            });
        }

        if ($request->filled('is_active')) {
            $query->where('is_active', filter_var($request->query('is_active'), FILTER_VALIDATE_BOOLEAN));
        }

        return response()->json([
            'data' => $query->orderBy('nama')->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'kode' => ['required', 'string', 'max:30', Rule::unique('mata_pelajarans', 'kode')],
            'nama' => ['required', 'string', 'max:150'],
            'deskripsi' => ['nullable', 'string', 'max:1000'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $mapel = MataPelajaran::query()->create([
            'kode' => strtoupper($validated['kode']),
            'nama' => $validated['nama'],
            'deskripsi' => $validated['deskripsi'] ?? null,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        ActivityLog::record('mapel.created', "Menambahkan mata pelajaran: {$mapel->nama}.", $mapel);

        return response()->json([
            'message' => 'Mata pelajaran berhasil ditambahkan.',
            'data' => $mapel->loadCount(['gurus', 'jadwals']),
        ], 201);
    }

    public function update(Request $request, MataPelajaran $mataPelajaran): JsonResponse
    {
        $validated = $request->validate([
            'kode' => ['required', 'string', 'max:30', Rule::unique('mata_pelajarans', 'kode')->ignore($mataPelajaran->id)],
            'nama' => ['required', 'string', 'max:150'],
            'deskripsi' => ['nullable', 'string', 'max:1000'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $mataPelajaran->update([
            'kode' => strtoupper($validated['kode']),
            'nama' => $validated['nama'],
            'deskripsi' => $validated['deskripsi'] ?? null,
            'is_active' => $validated['is_active'] ?? $mataPelajaran->is_active,
        ]);

        ActivityLog::record('mapel.updated', "Memperbarui mata pelajaran: {$mataPelajaran->nama}.", $mataPelajaran);

        return response()->json([
            'message' => 'Mata pelajaran berhasil diperbarui.',
            'data' => $mataPelajaran->loadCount(['gurus', 'jadwals']),
        ]);
    }

    public function destroy(MataPelajaran $mataPelajaran): JsonResponse
    {
        if ($mataPelajaran->jadwals()->where('is_active', true)->exists()) {
            return response()->json([
                'message' => 'Mata pelajaran masih digunakan pada jadwal aktif dan tidak dapat dihapus.',
            ], 422);
        }

        $mataPelajaran->delete();
        ActivityLog::record('mapel.deleted', "Menghapus mata pelajaran: {$mataPelajaran->nama}.", $mataPelajaran);

        return response()->json([
            'message' => 'Mata pelajaran berhasil dihapus.',
        ]);
    }
}
