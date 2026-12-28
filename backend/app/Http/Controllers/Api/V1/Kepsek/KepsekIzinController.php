<?php

namespace App\Http\Controllers\Api\V1\Kepsek;

use App\Http\Controllers\Controller;
use App\Models\AbsensiGuru;
use App\Models\ActivityLog;
use App\Models\PengajuanIzin;
use Carbon\CarbonPeriod;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class KepsekIzinController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = PengajuanIzin::query()
            ->where('pemohon_type', 'guru')
            ->with(['guru:id,nip,nama,no_hp', 'diprosesOleh:id,name']);

        if ($status = $request->query('status')) {
            if (in_array($status, ['menunggu', 'disetujui', 'ditolak'], true)) {
                $query->where('status', $status);
            }
        }

        if ($jenis = $request->query('jenis_izin')) {
            if (in_array($jenis, ['sakit', 'dinas_luar', 'cuti'], true)) {
                $query->where('jenis_izin', $jenis);
            }
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $query->whereHas('guru', fn ($q) => $q->where('nama', 'like', "%{$search}%")->orWhere('nip', 'like', "%{$search}%"));
        }

        $items = $query->orderByRaw("FIELD(status, 'menunggu', 'disetujui', 'ditolak')")
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (PengajuanIzin $izin) => [
                'id' => $izin->id,
                'guru' => $izin->guru,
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
        if ($pengajuanIzin->pemohon_type !== 'guru') {
            return response()->json(['message' => 'Pengajuan ini bukan izin guru.'], 422);
        }

        if ($pengajuanIzin->status !== 'menunggu') {
            return response()->json(['message' => 'Pengajuan izin ini sudah diproses sebelumnya.'], 422);
        }

        $validated = $request->validate([
            'catatan_keputusan' => ['nullable', 'string', 'max:500'],
        ]);

        DB::transaction(function () use ($request, $pengajuanIzin, $validated) {
            $pengajuanIzin->update([
                'status' => 'disetujui',
                'diproses_oleh_user_id' => $request->user()?->id,
                'diproses_at' => now(),
                'catatan_keputusan' => $validated['catatan_keputusan'] ?? 'Disetujui oleh Kepala Sekolah.',
            ]);

            $period = CarbonPeriod::create($pengajuanIzin->tanggal_mulai, $pengajuanIzin->tanggal_selesai);
            foreach ($period as $date) {
                AbsensiGuru::query()->withTrashed()->updateOrCreate(
                    [
                        'guru_id' => $pengajuanIzin->guru_id,
                        'tanggal' => $date->toDateString(),
                    ],
                    [
                        'status' => $pengajuanIzin->jenis_izin,
                        'menit_terlambat' => 0,
                        'keterangan' => "Izin disetujui: {$pengajuanIzin->alasan}",
                        'deleted_at' => null,
                    ],
                );
            }

            ActivityLog::record(
                'izin_guru.approved',
                "Menyetujui pengajuan izin guru ID #{$pengajuanIzin->id} ({$pengajuanIzin->jenis_izin}).",
                $pengajuanIzin,
                ['status' => 'menunggu'],
                ['status' => 'disetujui', 'catatan_keputusan' => $pengajuanIzin->catatan_keputusan],
            );
        });

        return response()->json([
            'message' => 'Pengajuan izin guru berhasil disetujui dan disinkronkan ke absensi.',
        ]);
    }

    public function reject(Request $request, PengajuanIzin $pengajuanIzin): JsonResponse
    {
        if ($pengajuanIzin->pemohon_type !== 'guru') {
            return response()->json(['message' => 'Pengajuan ini bukan izin guru.'], 422);
        }

        if ($pengajuanIzin->status !== 'menunggu') {
            return response()->json(['message' => 'Pengajuan izin ini sudah diproses sebelumnya.'], 422);
        }

        $validated = $request->validate([
            'catatan_keputusan' => ['required', 'string', 'max:500'],
        ]);

        $pengajuanIzin->update([
            'status' => 'ditolak',
            'diproses_oleh_user_id' => $request->user()?->id,
            'diproses_at' => now(),
            'catatan_keputusan' => $validated['catatan_keputusan'],
        ]);

        ActivityLog::record(
            'izin_guru.rejected',
            "Menolak pengajuan izin guru ID #{$pengajuanIzin->id}.",
            $pengajuanIzin,
            ['status' => 'menunggu'],
            ['status' => 'ditolak', 'catatan_keputusan' => $validated['catatan_keputusan']],
        );

        return response()->json([
            'message' => 'Pengajuan izin guru telah ditolak.',
        ]);
    }
}
