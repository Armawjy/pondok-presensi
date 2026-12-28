<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Guru;
use App\Models\Santri;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class UserManagementController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->query('per_page', 15), 1), 50);

        $query = User::query()->with(['roles:id,name', 'guru:id,user_id,nip,nama', 'santri:id,user_id,nis,nama_lengkap']);

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('username', 'like', "%{$search}%");
            });
        }

        if ($role = $request->query('role')) {
            if (in_array($role, ['admin', 'kepsek', 'guru', 'santri'], true)) {
                $query->role($role);
            }
        }

        if ($request->filled('is_active')) {
            $query->where('is_active', filter_var($request->query('is_active'), FILTER_VALIDATE_BOOLEAN));
        }

        $paginated = $query->orderBy('name')->paginate($perPage);

        return response()->json([
            'data' => $paginated->getCollection()->map(fn (User $u) => $this->format($u))->values(),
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
            'name' => ['required', 'string', 'max:150'],
            'username' => ['nullable', 'string', 'max:60', 'alpha_dash', Rule::unique('users', 'username')],
            'email' => ['required', 'email', 'max:150', Rule::unique('users', 'email')],
            'password' => ['required', 'string', 'min:8', 'max:255'],
            'role' => ['required', Rule::in(['admin', 'kepsek', 'guru', 'santri'])],
            'is_active' => ['sometimes', 'boolean'],
            'guru_id' => ['nullable', 'integer', 'exists:gurus,id'],
            'santri_id' => ['nullable', 'integer', 'exists:santris,id'],
        ]);

        if ($validated['role'] === 'guru' && ! empty($validated['guru_id'])) {
            $guru = Guru::query()->find($validated['guru_id']);
            if ($guru && $guru->user_id !== null) {
                return response()->json(['message' => 'Data guru tersebut sudah terhubung ke akun lain.'], 422);
            }
        }

        if ($validated['role'] === 'santri' && ! empty($validated['santri_id'])) {
            $santri = Santri::query()->find($validated['santri_id']);
            if ($santri && $santri->user_id !== null) {
                return response()->json(['message' => 'Data santri tersebut sudah terhubung ke akun lain.'], 422);
            }
        }

        $user = DB::transaction(function () use ($validated) {
            $user = User::query()->create([
                'name' => $validated['name'],
                'username' => $validated['username'] ?? null,
                'email' => $validated['email'],
                'password' => Hash::make($validated['password']),
                'is_active' => $validated['is_active'] ?? true,
                'email_verified_at' => now(),
            ]);
            $user->syncRoles([$validated['role']]);

            if ($validated['role'] === 'guru' && ! empty($validated['guru_id'])) {
                Guru::query()->whereKey($validated['guru_id'])->update(['user_id' => $user->id]);
            }
            if ($validated['role'] === 'santri' && ! empty($validated['santri_id'])) {
                Santri::query()->whereKey($validated['santri_id'])->update(['user_id' => $user->id]);
            }

            ActivityLog::record('user.created', "Membuat akun {$validated['role']}: {$user->email}.", $user);

            return $user;
        });

        $user->load(['roles:id,name', 'guru:id,user_id,nip,nama', 'santri:id,user_id,nis,nama_lengkap']);

        return response()->json([
            'message' => 'Akun pengguna berhasil dibuat.',
            'data' => $this->format($user),
        ], 201);
    }

    public function update(Request $request, User $user): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'username' => ['nullable', 'string', 'max:60', 'alpha_dash', Rule::unique('users', 'username')->ignore($user->id)],
            'email' => ['required', 'email', 'max:150', Rule::unique('users', 'email')->ignore($user->id)],
            'role' => ['required', Rule::in(['admin', 'kepsek', 'guru', 'santri'])],
            'is_active' => ['sometimes', 'boolean'],
            'guru_id' => ['nullable', 'integer', 'exists:gurus,id'],
            'santri_id' => ['nullable', 'integer', 'exists:santris,id'],
        ]);

        if ($user->id === $request->user()->id && isset($validated['is_active']) && ! $validated['is_active']) {
            return response()->json(['message' => 'Anda tidak dapat menonaktifkan akun Anda sendiri.'], 422);
        }

        if ($validated['role'] === 'guru' && ! empty($validated['guru_id'])) {
            $guru = Guru::query()->find($validated['guru_id']);
            if ($guru && $guru->user_id !== null && $guru->user_id !== $user->id) {
                return response()->json(['message' => 'Data guru tersebut sudah terhubung ke akun lain.'], 422);
            }
        }

        if ($validated['role'] === 'santri' && ! empty($validated['santri_id'])) {
            $santri = Santri::query()->find($validated['santri_id']);
            if ($santri && $santri->user_id !== null && $santri->user_id !== $user->id) {
                return response()->json(['message' => 'Data santri tersebut sudah terhubung ke akun lain.'], 422);
            }
        }

        DB::transaction(function () use ($user, $validated) {
            $user->update([
                'name' => $validated['name'],
                'username' => $validated['username'] ?? null,
                'email' => $validated['email'],
                'is_active' => $validated['is_active'] ?? $user->is_active,
            ]);
            $user->syncRoles([$validated['role']]);

            if (array_key_exists('guru_id', $validated)) {
                Guru::query()->where('user_id', $user->id)->update(['user_id' => null]);
                if ($validated['role'] === 'guru' && ! empty($validated['guru_id'])) {
                    Guru::query()->whereKey($validated['guru_id'])->update(['user_id' => $user->id]);
                }
            }

            if (array_key_exists('santri_id', $validated)) {
                Santri::query()->where('user_id', $user->id)->update(['user_id' => null]);
                if ($validated['role'] === 'santri' && ! empty($validated['santri_id'])) {
                    Santri::query()->whereKey($validated['santri_id'])->update(['user_id' => $user->id]);
                }
            }

            ActivityLog::record('user.updated', "Memperbarui akun {$user->email}.", $user);
        });

        $user->load(['roles:id,name', 'guru:id,user_id,nip,nama', 'santri:id,user_id,nis,nama_lengkap']);

        return response()->json([
            'message' => 'Akun pengguna berhasil diperbarui.',
            'data' => $this->format($user),
        ]);
    }

    public function toggleActive(Request $request, User $user): JsonResponse
    {
        if ($user->id === $request->user()->id) {
            return response()->json(['message' => 'Anda tidak dapat menonaktifkan akun Anda sendiri.'], 422);
        }

        $next = ! $user->is_active;
        $user->update(['is_active' => $next]);
        if (! $next) {
            $user->tokens()->delete();
        }

        ActivityLog::record('user.status_changed', "Mengubah status akun {$user->email} menjadi ".($next ? 'aktif' : 'nonaktif').'.', $user);

        return response()->json([
            'message' => 'Status akun berhasil diperbarui.',
            'data' => $this->format($user->fresh(['roles:id,name', 'guru:id,user_id,nip,nama', 'santri:id,user_id,nis,nama_lengkap'])),
        ]);
    }

    public function resetPassword(Request $request, User $user): JsonResponse
    {
        $validated = $request->validate([
            'password' => ['required', 'string', 'min:8', 'max:255', 'confirmed'],
        ]);

        $user->update(['password' => Hash::make($validated['password'])]);
        $user->tokens()->delete();

        ActivityLog::record('user.password_reset', "Mereset password akun {$user->email}.", $user);

        return response()->json([
            'message' => 'Password akun berhasil direset.',
        ]);
    }

    public function destroy(Request $request, User $user): JsonResponse
    {
        if ($user->id === $request->user()->id) {
            return response()->json(['message' => 'Anda tidak dapat menghapus akun Anda sendiri.'], 422);
        }

        $originalEmail = $user->email;

        DB::transaction(function () use ($user, $originalEmail) {
            Guru::query()->where('user_id', $user->id)->update(['user_id' => null]);
            Santri::query()->where('user_id', $user->id)->update(['user_id' => null]);
            $user->tokens()->delete();

            $suffix = '_del_'.$user->id.'_'.now()->timestamp;
            $archivedEmail = substr($originalEmail, 0, max(1, 255 - strlen($suffix))).$suffix;
            $user->forceFill([
                'username' => null,
                'email' => $archivedEmail,
                'is_active' => false,
            ])->save();

            $user->delete();
        });

        ActivityLog::record('user.deleted', "Menghapus akun {$originalEmail}.", $user);

        return response()->json([
            'message' => 'Akun pengguna berhasil dihapus.',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function format(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'username' => $user->username,
            'email' => $user->email,
            'is_active' => (bool) $user->is_active,
            'role' => $user->primaryRole(),
            'last_login_at' => $user->last_login_at?->toIso8601String(),
            'guru' => $user->guru ? ['id' => $user->guru->id, 'nip' => $user->guru->nip, 'nama' => $user->guru->nama] : null,
            'santri' => $user->santri ? ['id' => $user->santri->id, 'nis' => $user->santri->nis, 'nama_lengkap' => $user->santri->nama_lengkap] : null,
        ];
    }
}
