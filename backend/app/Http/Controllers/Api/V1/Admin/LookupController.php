<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Guru;
use App\Models\Kelas;
use App\Models\MataPelajaran;
use App\Models\Santri;
use App\Models\TahunAjaran;
use Illuminate\Http\JsonResponse;

class LookupController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => [
                'kelas' => Kelas::query()
                    ->where('is_active', true)
                    ->orderBy('nama')
                    ->get(['id', 'kode', 'nama', 'tingkat', 'kelompok_gender']),
                'gurus' => Guru::query()
                    ->where('is_active', true)
                    ->orderBy('nama')
                    ->get(['id', 'nip', 'nama', 'jenis_kelamin']),
                'mata_pelajarans' => MataPelajaran::query()
                    ->where('is_active', true)
                    ->orderBy('nama')
                    ->get(['id', 'kode', 'nama']),
                'tahun_ajarans' => TahunAjaran::query()
                    ->with(['semesters' => fn ($q) => $q->orderBy('nama')])
                    ->orderByDesc('is_active')
                    ->orderByDesc('nama')
                    ->get(['id', 'nama', 'is_active']),
                'unlinked_gurus' => Guru::query()
                    ->whereNull('user_id')
                    ->orderBy('nama')
                    ->get(['id', 'nip', 'nama']),
                'unlinked_santris' => Santri::query()
                    ->whereNull('user_id')
                    ->orderBy('nama_lengkap')
                    ->get(['id', 'nis', 'nama_lengkap']),
            ],
        ]);
    }
}
