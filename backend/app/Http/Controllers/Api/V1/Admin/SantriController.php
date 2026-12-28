<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Kelas;
use App\Models\QrToken;
use App\Models\Santri;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class SantriController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->query('per_page', 15), 1), 50);

        $query = Santri::query()
            ->with(['kelas:id,kode,nama,kelompok_gender', 'user:id,email,username,is_active', 'activeQrToken']);

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('nis', 'like', "%{$search}%")
                    ->orWhere('nama_lengkap', 'like', "%{$search}%");
            });
        }

        if ($request->filled('kelas_id')) {
            $query->where('kelas_id', (int) $request->query('kelas_id'));
        }

        if ($gender = $request->query('jenis_kelamin')) {
            if (in_array($gender, ['putra', 'putri'], true)) {
                $query->where('jenis_kelamin', $gender);
            }
        }

        if ($request->filled('status_aktif')) {
            $query->where('status_aktif', filter_var($request->query('status_aktif'), FILTER_VALIDATE_BOOLEAN));
        }

        $paginated = $query->orderBy('nama_lengkap')->paginate($perPage);

        return response()->json([
            'data' => $paginated->getCollection()->map(fn (Santri $s) => $this->format($s))->values(),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
        ]);
    }

    public function show(Santri $santri): JsonResponse
    {
        $santri->load(['kelas:id,kode,nama,kelompok_gender', 'user:id,email,username,is_active', 'activeQrToken']);

        return response()->json(['data' => $this->format($santri)]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nis' => ['required', 'string', 'max:30', Rule::unique('santris', 'nis')],
            'nama_lengkap' => ['required', 'string', 'max:150'],
            'jenis_kelamin' => ['required', Rule::in(['putra', 'putri'])],
            'kelas_id' => ['nullable', 'integer', 'exists:kelas,id'],
            'no_hp_wali' => ['nullable', 'string', 'max:25'],
            'status_aktif' => ['sometimes', 'boolean'],
            'foto' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);

        if (! empty($validated['kelas_id'])) {
            $kelas = Kelas::query()->find($validated['kelas_id']);
            if ($kelas && $kelas->kelompok_gender !== $validated['jenis_kelamin']) {
                return response()->json([
                    'message' => "Kelas {$kelas->nama} khusus untuk santri {$kelas->kelompok_gender}.",
                    'errors' => ['kelas_id' => ["Jenis kelamin santri tidak sesuai dengan kelas {$kelas->nama}."]],
                ], 422);
            }
        }

        $santri = DB::transaction(function () use ($request, $validated) {
            $fotoPath = $request->hasFile('foto')
                ? $request->file('foto')->store('photos/santris', 'local')
                : null;

            $santri = Santri::query()->create([
                'nis' => $validated['nis'],
                'nama_lengkap' => $validated['nama_lengkap'],
                'jenis_kelamin' => $validated['jenis_kelamin'],
                'kelas_id' => $validated['kelas_id'] ?? null,
                'no_hp_wali' => $validated['no_hp_wali'] ?? null,
                'foto' => $fotoPath,
                'status_aktif' => $validated['status_aktif'] ?? true,
            ]);

            QrToken::query()->create([
                'santri_id' => $santri->id,
                'token' => QrToken::generateSecureToken(),
                'is_active' => true,
                'generated_by' => $request->user()?->id,
                'generated_at' => now(),
            ]);

            ActivityLog::record(
                'santri.created',
                "Menambahkan santri baru: {$santri->nama_lengkap} ({$santri->nis}).",
                $santri,
                null,
                $santri->only(['nis', 'nama_lengkap', 'jenis_kelamin', 'kelas_id', 'status_aktif']),
            );

            return $santri;
        });

        $santri->load(['kelas:id,kode,nama,kelompok_gender', 'user:id,email,username,is_active', 'activeQrToken']);

        return response()->json([
            'message' => 'Data santri berhasil ditambahkan.',
            'data' => $this->format($santri),
        ], 201);
    }

    public function update(Request $request, Santri $santri): JsonResponse
    {
        $validated = $request->validate([
            'nis' => ['required', 'string', 'max:30', Rule::unique('santris', 'nis')->ignore($santri->id)],
            'nama_lengkap' => ['required', 'string', 'max:150'],
            'jenis_kelamin' => ['required', Rule::in(['putra', 'putri'])],
            'kelas_id' => ['nullable', 'integer', 'exists:kelas,id'],
            'no_hp_wali' => ['nullable', 'string', 'max:25'],
            'status_aktif' => ['sometimes', 'boolean'],
            'foto' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);

        if (! empty($validated['kelas_id'])) {
            $kelas = Kelas::query()->find($validated['kelas_id']);
            if ($kelas && $kelas->kelompok_gender !== $validated['jenis_kelamin']) {
                return response()->json([
                    'message' => "Kelas {$kelas->nama} khusus untuk santri {$kelas->kelompok_gender}.",
                    'errors' => ['kelas_id' => ["Jenis kelamin santri tidak sesuai dengan kelas {$kelas->nama}."]],
                ], 422);
            }
        }

        $old = $santri->only(['nis', 'nama_lengkap', 'jenis_kelamin', 'kelas_id', 'no_hp_wali', 'status_aktif']);

        DB::transaction(function () use ($request, $santri, $validated, $old) {
            $updateData = [
                'nis' => $validated['nis'],
                'nama_lengkap' => $validated['nama_lengkap'],
                'jenis_kelamin' => $validated['jenis_kelamin'],
                'kelas_id' => $validated['kelas_id'] ?? null,
                'no_hp_wali' => $validated['no_hp_wali'] ?? null,
                'status_aktif' => $validated['status_aktif'] ?? $santri->status_aktif,
            ];

            if ($request->hasFile('foto')) {
                if ($santri->foto && Storage::disk('local')->exists($santri->foto)) {
                    Storage::disk('local')->delete($santri->foto);
                }
                $updateData['foto'] = $request->file('foto')->store('photos/santris', 'local');
            }

            $santri->update($updateData);

            ActivityLog::record(
                'santri.updated',
                "Memperbarui data santri: {$santri->nama_lengkap} ({$santri->nis}).",
                $santri,
                $old,
                $santri->only(['nis', 'nama_lengkap', 'jenis_kelamin', 'kelas_id', 'no_hp_wali', 'status_aktif']),
            );
        });

        $santri->load(['kelas:id,kode,nama,kelompok_gender', 'user:id,email,username,is_active', 'activeQrToken']);

        return response()->json([
            'message' => 'Data santri berhasil diperbarui.',
            'data' => $this->format($santri),
        ]);
    }

    public function destroy(Santri $santri): JsonResponse
    {
        $santri->delete();

        ActivityLog::record(
            'santri.deleted',
            "Menghapus (soft delete) santri: {$santri->nama_lengkap} ({$santri->nis}).",
            $santri,
        );

        return response()->json([
            'message' => 'Data santri berhasil dihapus.',
        ]);
    }

    public function regenerateQr(Request $request, Santri $santri): JsonResponse
    {
        $newToken = DB::transaction(function () use ($request, $santri) {
            $santri->qrTokens()
                ->where('is_active', true)
                ->update([
                    'is_active' => false,
                    'revoked_at' => now(),
                ]);

            $token = QrToken::query()->create([
                'santri_id' => $santri->id,
                'token' => QrToken::generateSecureToken(),
                'is_active' => true,
                'generated_by' => $request->user()?->id,
                'generated_at' => now(),
            ]);

            ActivityLog::record(
                'santri.qr_regenerated',
                "Meregenerasi token QR santri: {$santri->nama_lengkap} ({$santri->nis}).",
                $santri,
                null,
                ['token_prefix' => substr($token->token, 0, 8).'...', 'generated_at' => $token->generated_at?->toIso8601String()],
            );

            return $token;
        });

        return response()->json([
            'message' => 'Token QR santri berhasil diregenerasi.',
            'data' => [
                'token_preview' => substr($newToken->token, 0, 10).'...',
                'generated_at' => $newToken->generated_at?->toIso8601String(),
                'is_active' => true,
            ],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function format(Santri $santri): array
    {
        return [
            'id' => $santri->id,
            'nis' => $santri->nis,
            'nama_lengkap' => $santri->nama_lengkap,
            'jenis_kelamin' => $santri->jenis_kelamin,
            'kelas_id' => $santri->kelas_id,
            'kelas' => $santri->kelas,
            'no_hp_wali' => $santri->no_hp_wali,
            'foto_url' => $santri->foto ? "/api/v1/media/santris/{$santri->id}/photo" : null,
            'status_aktif' => (bool) $santri->status_aktif,
            'user' => $santri->user,
            'qr_token' => $santri->activeQrToken ? [
                'preview' => substr($santri->activeQrToken->token, 0, 10).'...',
                'is_active' => true,
                'generated_at' => $santri->activeQrToken->generated_at?->toIso8601String(),
            ] : null,
        ];
    }
}
