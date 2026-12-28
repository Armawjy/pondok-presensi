<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AbsensiSantri;
use App\Models\ActivityLog;
use App\Models\PengajuanIzin;
use Carbon\CarbonPeriod;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SantriIzinApprovalController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = PengajuanIzin::query()
            ->where('pemohon_type', 'santri')
            ->with(['santri:id,nis,nama_lengkap,kelas_id,jenis_kelamin', 'santri.kelas:id,nama', 'diprosesOleh:id,name']);

        if ($user->hasRole('guru') && ! $user->hasRole('admin')) {
            $guru = $user->guru;
            if (! $guru) {
                return response()->json(['data' => []]);
            }
            $assignedIds = $guru->assignedKelasIds();
            $query->whereHas('santri', fn ($q) => $q->whereIn('kelas_id', $assignedIds));
        }

        if ($status = $request->query('status')) {
            if (in_array($status, ['menunggu', 'disetujui', 'ditolak'], true)) {
                $query->where('status', $status);
            }
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $query->whereHas('santri', fn ($q) => $q->where('nama_lengkap', 'like', "%{$search}%")->orWhere('nis', 'like', "%{$search}%"));
        }

        $items = $query->orderByRaw("FIELD(status, 'menunggu', 'disetujui', 'ditolak')")
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (PengajuanIzin $izin) => [
                'id' => $izin->id,
                'santri' => [
                    'id' => $izin->santri?->id,
                    'nis' => $izin->santri?->nis,
                    'nama_lengkap' => $izin->santri?->nama_lengkap,
                    'kelas' => $izin->santri?->kelas?->nama ?? '-',
                ],
                'jenis_izin' => $izin->jenis_izin,
                'tanggal_mulai' => $izin->tanggal_mulai->toDateString(),
                'tanggal_selesai' => $izin->tanggal_selesai->toDateString(),
                'alasan' => $izin->alasan,
                'lampiran_url' => $izin->lampiran_path ? "/api/v1/media/pengajuan-izin/{$izin->id}/lampiran" : null,
                'status' => $izin->status,
                'diproses_oleh' => $izin->diprosesOleh?->name,
                'diproses_at' => $izin->diproses_at?->toIso8601String(),
                'catatan_keputusan' => $izin->catatan_keputusan,
                'created_at' => $izin->created_at?->toIso8601String(),
            ])->values();

        return response()->json(['data' => $items]);
    }

    public function approve(Request $request, PengajuanIzin $pengajuanIzin): JsonResponse
    {
        if ($pengajuanIzin->pemohon_type !== 'santri') {
            return response()->json(['message' => 'Pengajuan ini bukan izin santri.'], 422);
        }
        if ($pengajuanIzin->status !== 'menunggu') {
            return response()->json(['message' => 'Pengajuan izin ini sudah diproses sebelumnya.'], 422);
        }

        $user = $request->user();
        $santri = $pengajuanIzin->santri;
        if ($user->hasRole('guru') && ! $user->hasRole('admin')) {
            if (! $user->guru || ! $santri || ! $user->guru->assignedKelasIds()->contains($santri->kelas_id)) {
                return response()->json(['message' => 'Anda hanya dapat memproses izin santri kelas binaan/ajar Anda.'], 403);
            }
        }

        $validated = $request->validate([
            'catatan_keputusan' => ['nullable', 'string', 'max:500'],
        ]);

        DB::transaction(function () use ($user, $pengajuanIzin, $santri, $validated) {
            $pengajuanIzin->update([
                'status' => 'disetujui',
                'diproses_oleh_user_id' => $user->id,
                'diproses_at' => now(),
                'catatan_keputusan' => $validated['catatan_keputusan'] ?? 'Disetujui.',
            ]);

            $period = CarbonPeriod::create($pengajuanIzin->tanggal_mulai, $pengajuanIzin->tanggal_selesai);
            $mappedStatus = $pengajuanIzin->jenis_izin === 'sakit' ? 'sakit' : 'izin_pulang';

            foreach ($period as $date) {
                $existing = AbsensiSantri::query()
                    ->withTrashed()
                    ->where('santri_id', $pengajuanIzin->santri_id)
                    ->whereDate('tanggal', $date->toDateString())
                    ->first();

                $payload = [
                    'kelas_id' => $santri?->kelas_id,
                    'status' => $mappedStatus,
                    'diinput_oleh_user_id' => $user->id,
                    'keterangan' => "Izin disetujui: {$pengajuanIzin->alasan}",
                    'deleted_at' => null,
                ];

                if ($mappedStatus === 'izin_pulang') {
                    $payload['metode_pulang'] = 'izin';
                } else {
                    $payload['metode_datang'] = 'izin';
                }

                if ($existing) {
                    $existing->update($payload);
                } else {
                    AbsensiSantri::query()->create([
                        'santri_id' => $pengajuanIzin->santri_id,
                        'tanggal' => $date->toDateString(),
                        ...$payload,
                    ]);
                }
            }

            ActivityLog::record(
                'izin_santri.approved',
                "Menyetujui pengajuan izin santri ID #{$pengajuanIzin->id} ({$pengajuanIzin->jenis_izin}).",
                $pengajuanIzin,
                ['status' => 'menunggu'],
                ['status' => 'disetujui'],
            );
        });

        return response()->json([
            'message' => 'Pengajuan izin santri berhasil disetujui.',
        ]);
    }

    public function reject(Request $request, PengajuanIzin $pengajuanIzin): JsonResponse
    {
        if ($pengajuanIzin->pemohon_type !== 'santri') {
            return response()->json(['message' => 'Pengajuan ini bukan izin santri.'], 422);
        }
        if ($pengajuanIzin->status !== 'menunggu') {
            return response()->json(['message' => 'Pengajuan izin ini sudah diproses sebelumnya.'], 422);
        }

        $user = $request->user();
        $santri = $pengajuanIzin->santri;
        if ($user->hasRole('guru') && ! $user->hasRole('admin')) {
            if (! $user->guru || ! $santri || ! $user->guru->assignedKelasIds()->contains($santri->kelas_id)) {
                return response()->json(['message' => 'Anda hanya dapat memproses izin santri kelas binaan/ajar Anda.'], 403);
            }
        }

        $validated = $request->validate([
            'catatan_keputusan' => ['required', 'string', 'max:500'],
        ]);

        $pengajuanIzin->update([
            'status' => 'ditolak',
            'diproses_oleh_user_id' => $user->id,
            'diproses_at' => now(),
            'catatan_keputusan' => $validated['catatan_keputusan'],
        ]);

        ActivityLog::record(
            'izin_santri.rejected',
            "Menolak pengajuan izin santri ID #{$pengajuanIzin->id}.",
            $pengajuanIzin,
            ['status' => 'menunggu'],
            ['status' => 'ditolak', 'catatan_keputusan' => $validated['catatan_keputusan']],
        );

        return response()->json([
            'message' => 'Pengajuan izin santri telah ditolak.',
        ]);
    }
}
