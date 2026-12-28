<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Semester;
use App\Models\TahunAjaran;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class TahunAjaranController extends Controller
{
    public function index(): JsonResponse
    {
        $items = TahunAjaran::query()
            ->with(['semesters' => fn ($q) => $q->orderBy('nama')])
            ->orderByDesc('is_active')
            ->orderByDesc('nama')
            ->get();

        return response()->json(['data' => $items]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nama' => ['required', 'string', 'max:50', Rule::unique('tahun_ajarans', 'nama')],
            'tanggal_mulai' => ['required', 'date'],
            'tanggal_selesai' => ['required', 'date', 'after:tanggal_mulai'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $ta = DB::transaction(function () use ($validated) {
            if (! empty($validated['is_active'])) {
                TahunAjaran::query()->update(['is_active' => false]);
            }

            $ta = TahunAjaran::query()->create([
                'nama' => $validated['nama'],
                'tanggal_mulai' => $validated['tanggal_mulai'],
                'tanggal_selesai' => $validated['tanggal_selesai'],
                'is_active' => (bool) ($validated['is_active'] ?? false),
            ]);

            $startYear = date('Y', strtotime($validated['tanggal_mulai']));
            $endYear = date('Y', strtotime($validated['tanggal_selesai']));

            Semester::query()->create([
                'tahun_ajaran_id' => $ta->id,
                'nama' => 'ganjil',
                'tanggal_mulai' => $validated['tanggal_mulai'],
                'tanggal_selesai' => "{$startYear}-12-31",
                'is_active' => $ta->is_active,
            ]);
            Semester::query()->create([
                'tahun_ajaran_id' => $ta->id,
                'nama' => 'genap',
                'tanggal_mulai' => "{$endYear}-01-01",
                'tanggal_selesai' => $validated['tanggal_selesai'],
                'is_active' => false,
            ]);

            ActivityLog::record('tahun_ajaran.created', "Menambahkan tahun ajaran {$ta->nama}.", $ta);

            return $ta;
        });

        return response()->json([
            'message' => 'Tahun ajaran berhasil ditambahkan.',
            'data' => $ta->load('semesters'),
        ], 201);
    }

    public function update(Request $request, TahunAjaran $tahunAjaran): JsonResponse
    {
        $validated = $request->validate([
            'nama' => ['required', 'string', 'max:50', Rule::unique('tahun_ajarans', 'nama')->ignore($tahunAjaran->id)],
            'tanggal_mulai' => ['required', 'date'],
            'tanggal_selesai' => ['required', 'date', 'after:tanggal_mulai'],
        ]);

        $tahunAjaran->update($validated);
        ActivityLog::record('tahun_ajaran.updated', "Memperbarui tahun ajaran {$tahunAjaran->nama}.", $tahunAjaran);

        return response()->json([
            'message' => 'Tahun ajaran berhasil diperbarui.',
            'data' => $tahunAjaran->load('semesters'),
        ]);
    }

    public function activate(TahunAjaran $tahunAjaran): JsonResponse
    {
        DB::transaction(function () use ($tahunAjaran) {
            TahunAjaran::query()->update(['is_active' => false]);
            $tahunAjaran->update(['is_active' => true]);
            ActivityLog::record('tahun_ajaran.activated', "Mengaktifkan tahun ajaran {$tahunAjaran->nama}.", $tahunAjaran);
        });

        return response()->json([
            'message' => "Tahun ajaran {$tahunAjaran->nama} berhasil diaktifkan.",
            'data' => $tahunAjaran->fresh()->load('semesters'),
        ]);
    }

    public function activateSemester(Semester $semester): JsonResponse
    {
        DB::transaction(function () use ($semester) {
            Semester::query()->update(['is_active' => false]);
            TahunAjaran::query()->update(['is_active' => false]);

            $semester->update(['is_active' => true]);
            $semester->tahunAjaran()->update(['is_active' => true]);

            ActivityLog::record(
                'semester.activated',
                "Mengaktifkan semester {$semester->nama} pada tahun ajaran {$semester->tahunAjaran?->nama}.",
                $semester,
            );
        });

        return response()->json([
            'message' => "Semester {$semester->nama} berhasil diaktifkan.",
            'data' => $semester->fresh()->load('tahunAjaran'),
        ]);
    }
}
