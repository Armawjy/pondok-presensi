<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Resources\UserResource;
use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(LoginRequest $request): JsonResponse
    {
        $identifier = Str::trim($request->string('login')->toString());
        $password = $request->string('password')->toString();

        $user = User::query()
            ->with('roles')
            ->where(function ($query) use ($identifier) {
                $query->where('email', $identifier)
                    ->orWhere('username', $identifier);
            })
            ->first();

        if (! $user || ! Hash::check($password, $user->password)) {
            throw ValidationException::withMessages([
                'login' => ['Email/username atau kata sandi tidak sesuai.'],
            ]);
        }

        if (! $user->is_active) {
            return response()->json([
                'message' => 'Akun Anda sedang dinonaktifkan. Hubungi administrator pondok.',
            ], 403);
        }

        if (! $user->primaryRole()) {
            return response()->json([
                'message' => 'Akun belum memiliki role. Hubungi administrator pondok.',
            ], 403);
        }

        $user->forceFill([
            'last_login_at' => now(),
        ])->save();

        $payload = [
            'message' => 'Login berhasil.',
            'user' => (new UserResource($user->load('roles', 'permissions')))->resolve($request),
        ];

        if ($request->hasSession()) {
            Auth::guard('web')->login($user, $request->boolean('remember'));
            $request->session()->regenerate();
        } else {
            $token = $user->createToken('api-client')->plainTextToken;
            $payload['token'] = $token;
        }

        return response()->json($payload);
    }

    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user()->load('roles', 'permissions');

        return response()->json([
            'user' => (new UserResource($user))->resolve($request),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user) {
            $currentToken = $user->currentAccessToken();
            if ($currentToken && method_exists($currentToken, 'delete')) {
                $currentToken->delete();
            }
        }

        if ($request->hasSession()) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json([
            'message' => 'Logout berhasil.',
        ]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'username' => ['nullable', 'string', 'max:60', 'alpha_dash', Rule::unique('users', 'username')->ignore($user->id)],
            'email' => ['required', 'email', 'max:150', Rule::unique('users', 'email')->ignore($user->id)],
            'avatar' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'remove_avatar' => ['nullable', 'boolean'],
            'current_password' => ['required_with:password', 'nullable', 'string'],
            'password' => ['nullable', 'string', 'min:8', 'max:255', 'confirmed'],
        ]);

        if (! empty($validated['password'])) {
            if (! Hash::check((string) ($validated['current_password'] ?? ''), $user->password)) {
                throw ValidationException::withMessages([
                    'current_password' => ['Password saat ini tidak sesuai.'],
                ]);
            }
            $user->password = Hash::make($validated['password']);
        }

        if ($request->hasFile('avatar')) {
            if ($user->avatar && Storage::disk('local')->exists($user->avatar)) {
                Storage::disk('local')->delete($user->avatar);
            }
            $user->avatar = $request->file('avatar')->store('avatars/users', 'local');
        } elseif ($request->boolean('remove_avatar') && $user->avatar) {
            if (Storage::disk('local')->exists($user->avatar)) {
                Storage::disk('local')->delete($user->avatar);
            }
            $user->avatar = null;
        }

        $username = isset($validated['username']) ? trim((string) $validated['username']) : '';
        $user->name = $validated['name'];
        $user->username = $username === '' ? null : $username;
        $user->email = $validated['email'];
        $user->updated_at = now();
        $user->save();

        ActivityLog::record('profile.updated', "Memperbarui profil akun {$user->email}.", $user);

        return response()->json([
            'message' => 'Profil berhasil diperbarui.',
            'user' => (new UserResource($user->fresh(['roles', 'permissions'])))->resolve($request),
        ]);
    }

    public function deleteAvatar(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if ($user->avatar && Storage::disk('local')->exists($user->avatar)) {
            Storage::disk('local')->delete($user->avatar);
        }

        $user->avatar = null;
        $user->updated_at = now();
        $user->save();

        ActivityLog::record('profile.avatar_deleted', "Menghapus foto profil akun {$user->email}.", $user);

        return response()->json([
            'message' => 'Foto profil berhasil dihapus.',
            'user' => (new UserResource($user->fresh(['roles', 'permissions'])))->resolve($request),
        ]);
    }
}
