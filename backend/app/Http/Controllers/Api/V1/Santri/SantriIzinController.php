<?php

namespace App\Http\Controllers\Api\V1\Santri;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\PengajuanIzin;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class SantriIzinController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $santri = $request->user()->santri;
        if (! $santri) {
            return response()->json(['message' => 'Akun belum terhubung ke data santri.'], 422);
        }

        $items = PengajuanIzin::query()
            ->where('pemohon_type', 'santri')
            ->where('santri_id', $santri->id)
            ->with('diprosesOleh:id,name')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (PengajuanIzin $izin) => [
                'id' => $izin->id,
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

    public function store(Request $request): JsonResponse
    {
        $santri = $request->user()->santri;
        if (! $santri) {
            return response()->json(['message' => 'Akun belum terhubung ke data santri.'], 422);
        }

        $validated = $request->validate([
            'jenis_izin' => ['required', Rule::in(['sakit', 'izin_pulang'])],
            'tanggal_mulai' => ['required', 'date'],
            'tanggal_selesai' => ['required', 'date', 'after_or_equal:tanggal_mulai'],
            'alasan' => ['required', 'string', 'max:1000'],
            'lampiran' => ['nullable', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:3072'],
        ]);

        $path = $request->hasFile('lampiran')
            ? $request->file('lampiran')->store('attachments/izin/santri', 'local')
            : null;

        // Tidak mengubah absensi sebelum disetujui (Rule 8).
        $izin = PengajuanIzin::query()->create([
            'pemohon_type' => 'santri',
            'guru_id' => null,
            'santri_id' => $santri->id,
            'jenis_izin' => $validated['jenis_izin'],
            'tanggal_mulai' => $validated['tanggal_mulai'],
            'tanggal_selesai' => $validated['tanggal_selesai'],
            'alasan' => $validated['alasan'],
            'lampiran_path' => $path,
            'status' => 'menunggu',
        ]);

        ActivityLog::record(
            'izin_santri.submitted',
            "Santri {$santri->nama_lengkap} mengajukan {$izin->jenis_izin}.",
            $izin,
        );

        return response()->json([
            'message' => 'Pengajuan izin berhasil dikirim dan menunggu persetujuan.',
            'data' => [
                'id' => $izin->id,
                'status' => $izin->status,
            ],
        ], 201);
    }
}
