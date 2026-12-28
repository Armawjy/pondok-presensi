<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AbsensiGuru;
use App\Models\Guru;
use App\Models\PengajuanIzin;
use App\Models\Santri;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MediaController extends Controller
{
    public function santriPhoto(Request $request, Santri $santri): StreamedResponse
    {
        $user = $request->user();
        $allowed = $user->hasAnyRole(['admin', 'kepsek'])
            || ($user->hasRole('guru') && $user->guru && $user->guru->assignedKelasIds()->contains($santri->kelas_id))
            || ($user->hasRole('santri') && $user->santri?->id === $santri->id);

        if (! $allowed) {
            abort(403, 'Anda tidak memiliki akses untuk melihat foto santri ini.');
        }

        if (! $santri->foto || ! Storage::disk('local')->exists($santri->foto)) {
            abort(404, 'Foto santri tidak ditemukan.');
        }

        return Storage::disk('local')->response($santri->foto);
    }

    public function guruPhoto(Request $request, Guru $guru): StreamedResponse
    {
        $user = $request->user();
        $allowed = $user->hasAnyRole(['admin', 'kepsek', 'guru']);

        if (! $allowed && $user->hasRole('santri') && $user->santri?->kelas_id) {
            $kelasId = $user->santri->kelas_id;
            $allowed = $guru->kelasWali()->whereKey($kelasId)->exists()
                || $guru->jadwals()->where('kelas_id', $kelasId)->where('is_active', true)->exists();
        }

        if (! $allowed) {
            abort(403, 'Anda tidak memiliki akses untuk melihat foto guru ini.');
        }

        if (! $guru->foto || ! Storage::disk('local')->exists($guru->foto)) {
            abort(404, 'Foto guru tidak ditemukan.');
        }

        return Storage::disk('local')->response($guru->foto);
    }

    public function guruSelfie(Request $request, AbsensiGuru $absensiGuru, string $type): StreamedResponse
    {
        $user = $request->user();
        $allowed = $user->hasAnyRole(['admin', 'kepsek'])
            || ($user->hasRole('guru') && $user->guru?->id === $absensiGuru->guru_id);

        if (! $allowed) {
            abort(403, 'Anda tidak memiliki akses untuk melihat foto absensi ini.');
        }

        $path = $type === 'pulang' ? $absensiGuru->foto_pulang : $absensiGuru->foto_masuk;
        if (! $path || ! Storage::disk('local')->exists($path)) {
            abort(404, 'Foto selfie absensi tidak ditemukan.');
        }

        return Storage::disk('local')->response($path);
    }

    public function izinLampiran(Request $request, PengajuanIzin $pengajuanIzin): StreamedResponse
    {
        $user = $request->user();
        $allowed = false;

        if ($user->hasRole('admin')) {
            $allowed = true;
        } elseif ($user->hasRole('kepsek') && $pengajuanIzin->pemohon_type === 'guru') {
            $allowed = true;
        } elseif ($user->hasRole('guru')) {
            $guru = $user->guru;
            if ($guru) {
                if ($pengajuanIzin->pemohon_type === 'guru' && $pengajuanIzin->guru_id === $guru->id) {
                    $allowed = true;
                } elseif ($pengajuanIzin->pemohon_type === 'santri') {
                    $santri = $pengajuanIzin->santri;
                    if ($santri && $guru->assignedKelasIds()->contains($santri->kelas_id)) {
                        $allowed = true;
                    }
                }
            }
        } elseif ($user->hasRole('santri')) {
            $santri = $user->santri;
            if ($santri && $pengajuanIzin->pemohon_type === 'santri' && $pengajuanIzin->santri_id === $santri->id) {
                $allowed = true;
            }
        }

        if (! $allowed) {
            abort(403, 'Anda tidak memiliki akses ke lampiran izin ini.');
        }

        if (! $pengajuanIzin->lampiran_path || ! Storage::disk('local')->exists($pengajuanIzin->lampiran_path)) {
            abort(404, 'Lampiran izin tidak ditemukan.');
        }

        return Storage::disk('local')->response($pengajuanIzin->lampiran_path);
    }

    public function userAvatar(Request $request, User $user): StreamedResponse
    {
        $viewer = $request->user();
        $allowed = $viewer->id === $user->id || $viewer->hasAnyRole(['admin', 'kepsek']);

        if (! $allowed) {
            abort(403, 'Anda tidak memiliki akses untuk melihat foto profil ini.');
        }

        if (! $user->avatar || ! Storage::disk('local')->exists($user->avatar)) {
            abort(404, 'Foto profil tidak ditemukan.');
        }

        return Storage::disk('local')->response($user->avatar);
    }
}
