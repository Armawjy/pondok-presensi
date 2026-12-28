<?php

namespace App\Http\Controllers\Api\V1\Guru;

use App\Http\Controllers\Controller;
use App\Models\AbsensiSantri;
use App\Models\ActivityLog;
use App\Models\Kelas;
use App\Models\PengaturanSistem;
use App\Models\QrToken;
use App\Models\Santri;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class SantriAttendanceController extends Controller
{
    public function kelasRoster(Request $request): JsonResponse
    {
        $guru = $request->user()->guru;
        if (! $guru) {
            return response()->json(['message' => 'Akun guru belum terhubung ke profil guru.'], 422);
        }

        $assignedIds = $guru->assignedKelasIds();
        $classes = Kelas::query()
            ->whereIn('id', $assignedIds)
            ->orderBy('nama')
            ->get(['id', 'kode', 'nama', 'kelompok_gender']);

        $tanggal = (string) $request->query('tanggal', Carbon::today()->toDateString());
        if (! preg_match('/^\d{4}-\d{2}-\d{2}$/', $tanggal)) {
            $tanggal = Carbon::today()->toDateString();
        }

        $selectedKelasId = $request->filled('kelas_id')
            ? (int) $request->query('kelas_id')
            : $classes->first()?->id;

        if ($selectedKelasId && ! $assignedIds->contains($selectedKelasId)) {
            return response()->json([
                'message' => 'Anda tidak memiliki akses ke kelas tersebut.',
            ], 403);
        }

        $roster = [];
        if ($selectedKelasId) {
            $santris = Santri::query()
                ->where('kelas_id', $selectedKelasId)
                ->where('status_aktif', true)
                ->orderBy('nama_lengkap')
                ->get(['id', 'nis', 'nama_lengkap', 'jenis_kelamin', 'kelas_id']);

            $absensis = AbsensiSantri::query()
                ->whereIn('santri_id', $santris->pluck('id'))
                ->whereDate('tanggal', $tanggal)
                ->get()
                ->keyBy('santri_id');

            $roster = $santris->map(function (Santri $s) use ($absensis) {
                $a = $absensis->get($s->id);

                return [
                    'santri_id' => $s->id,
                    'nis' => $s->nis,
                    'nama_lengkap' => $s->nama_lengkap,
                    'jenis_kelamin' => $s->jenis_kelamin,
                    'absensi' => $a ? [
                        'id' => $a->id,
                        'status' => $a->status,
                        'waktu_datang' => $a->waktu_datang?->format('H:i'),
                        'waktu_pulang' => $a->waktu_pulang?->format('H:i'),
                        'menit_terlambat' => (int) $a->menit_terlambat,
                        'metode_datang' => $a->metode_datang,
                        'keterangan' => $a->keterangan,
                    ] : null,
                ];
            })->values();
        }

        return response()->json([
            'data' => [
                'tanggal' => $tanggal,
                'kelas_list' => $classes,
                'selected_kelas_id' => $selectedKelasId,
                'roster' => $roster,
            ],
        ]);
    }

    public function scanQr(Request $request): JsonResponse
    {
        $guru = $request->user()->guru;
        if (! $guru) {
            return response()->json(['message' => 'Akun guru belum terhubung ke profil guru.'], 422);
        }

        $validated = $request->validate([
            'token' => ['required', 'string', 'max:200'],
            'mode' => ['required', Rule::in(['datang', 'pulang'])],
        ]);

        $tokenStr = trim($validated['token']);
        $mode = $validated['mode'];

        $qrToken = QrToken::query()
            ->where('token', $tokenStr)
            ->where('is_active', true)
            ->with(['santri.kelas:id,nama'])
            ->first();

        if (! $qrToken || ($qrToken->expires_at && $qrToken->expires_at->isPast())) {
            return response()->json([
                'message' => 'QR Code tidak valid atau sudah tidak aktif.',
            ], 422);
        }

        $santri = $qrToken->santri;
        if (! $santri || ! $santri->status_aktif) {
            return response()->json([
                'message' => 'Data santri tidak ditemukan atau sedang nonaktif.',
            ], 422);
        }

        if (! $guru->assignedKelasIds()->contains($santri->kelas_id)) {
            return response()->json([
                'message' => "Santri {$santri->nama_lengkap} bukan anggota kelas binaan/ajar Anda.",
            ], 403);
        }

        $setting = PengaturanSistem::current();
        $serverNow = now();
        $todayStr = $serverNow->toDateString();

        $existing = AbsensiSantri::query()
            ->where('santri_id', $santri->id)
            ->whereDate('tanggal', $todayStr)
            ->first();

        if ($mode === 'datang') {
            if ($existing && $existing->waktu_datang !== null) {
                return response()->json([
                    'message' => "Scan ganda ditolak: {$santri->nama_lengkap} sudah absen datang pada pukul ".$existing->waktu_datang->format('H:i').'.',
                ], 422);
            }

            $jamMasuk = $setting?->jam_masuk ?? '07:00:00';
            $toleransi = (int) ($setting?->batas_keterlambatan_menit ?? 15);
            $deadline = Carbon::createFromFormat('Y-m-d H:i:s', "{$todayStr} {$jamMasuk}")->addMinutes($toleransi);
            $isLate = $serverNow->greaterThan($deadline);
            $menitTerlambat = $isLate
                ? (int) Carbon::createFromFormat('Y-m-d H:i:s', "{$todayStr} {$jamMasuk}")->diffInMinutes($serverNow)
                : 0;
            $status = $isLate ? 'terlambat' : 'hadir';

            $record = DB::transaction(function () use ($request, $guru, $santri, $existing, $todayStr, $serverNow, $status, $menitTerlambat) {
                if ($existing) {
                    $existing->update([
                        'waktu_datang' => $serverNow,
                        'status' => $status,
                        'menit_terlambat' => $menitTerlambat,
                        'metode_datang' => 'qr',
                        'scanned_datang_by_guru_id' => $guru->id,
                        'diinput_oleh_user_id' => $request->user()?->id,
                    ]);
                    $record = $existing->fresh();
                } else {
                    $record = AbsensiSantri::query()->create([
                        'santri_id' => $santri->id,
                        'kelas_id' => $santri->kelas_id,
                        'tanggal' => $todayStr,
                        'waktu_datang' => $serverNow,
                        'status' => $status,
                        'menit_terlambat' => $menitTerlambat,
                        'metode_datang' => 'qr',
                        'scanned_datang_by_guru_id' => $guru->id,
                        'diinput_oleh_user_id' => $request->user()?->id,
                    ]);
                }

                ActivityLog::record(
                    'absensi_santri.scan_datang',
                    "Scan QR datang santri {$santri->nama_lengkap} ({$status}) oleh {$guru->nama}.",
                    $record,
                    null,
                    ['mode' => 'datang', 'status' => $status, 'waktu' => $serverNow->toIso8601String()],
                );

                return $record;
            });

            return response()->json([
                'message' => $isLate
                    ? "{$santri->nama_lengkap} tercatat TERLAMBAT ({$menitTerlambat} menit)."
                    : "{$santri->nama_lengkap} tercatat HADIR.",
                'data' => [
                    'mode' => 'datang',
                    'santri' => [
                        'id' => $santri->id,
                        'nis' => $santri->nis,
                        'nama_lengkap' => $santri->nama_lengkap,
                        'kelas' => $santri->kelas?->nama ?? '-',
                    ],
                    'status' => $record->status,
                    'waktu' => $serverNow->format('H:i:s'),
                    'menit_terlambat' => (int) $record->menit_terlambat,
                ],
            ]);
        }

        // Mode pulang
        if (! $existing || $existing->waktu_datang === null) {
            return response()->json([
                'message' => "{$santri->nama_lengkap} belum melakukan absensi datang hari ini.",
            ], 422);
        }

        if ($existing->waktu_pulang !== null) {
            return response()->json([
                'message' => "Scan ganda ditolak: {$santri->nama_lengkap} sudah absen pulang pada pukul ".$existing->waktu_pulang->format('H:i').'.',
            ], 422);
        }

        DB::transaction(function () use ($request, $guru, $santri, $existing, $serverNow) {
            $existing->update([
                'waktu_pulang' => $serverNow,
                'metode_pulang' => 'qr',
                'scanned_pulang_by_guru_id' => $guru->id,
                'diinput_oleh_user_id' => $request->user()?->id,
            ]);

            ActivityLog::record(
                'absensi_santri.scan_pulang',
                "Scan QR pulang santri {$santri->nama_lengkap} oleh {$guru->nama}.",
                $existing,
                null,
                ['mode' => 'pulang', 'waktu' => $serverNow->toIso8601String()],
            );
        });

        return response()->json([
            'message' => "{$santri->nama_lengkap} berhasil absen PULANG.",
            'data' => [
                'mode' => 'pulang',
                'santri' => [
                    'id' => $santri->id,
                    'nis' => $santri->nis,
                    'nama_lengkap' => $santri->nama_lengkap,
                    'kelas' => $santri->kelas?->nama ?? '-',
                ],
                'status' => $existing->status,
                'waktu' => $serverNow->format('H:i:s'),
                'menit_terlambat' => (int) $existing->menit_terlambat,
            ],
        ]);
    }

    public function manualInput(Request $request): JsonResponse
    {
        $guru = $request->user()->guru;
        if (! $guru) {
            return response()->json(['message' => 'Akun guru belum terhubung ke profil guru.'], 422);
        }

        $validated = $request->validate([
            'santri_id' => ['required', 'integer', 'exists:santris,id'],
            'tanggal' => ['nullable', 'date', 'before_or_equal:today'],
            'status' => ['required', Rule::in(['sakit', 'izin', 'alfa', 'izin_pulang'])],
            'keterangan' => ['nullable', 'string', 'max:500'],
        ]);

        $santri = Santri::query()->findOrFail($validated['santri_id']);
        if (! $guru->assignedKelasIds()->contains($santri->kelas_id)) {
            return response()->json([
                'message' => 'Anda hanya dapat menginput absensi manual untuk santri di kelas binaan/ajar Anda.',
            ], 403);
        }

        $tanggal = $validated['tanggal'] ?? Carbon::today()->toDateString();
        $serverNow = now();

        $record = DB::transaction(function () use ($request, $guru, $santri, $tanggal, $validated, $serverNow) {
            $existing = AbsensiSantri::query()
                ->where('santri_id', $santri->id)
                ->whereDate('tanggal', $tanggal)
                ->first();

            $old = $existing?->only(['status', 'keterangan', 'waktu_pulang']);

            $updateData = [
                'kelas_id' => $santri->kelas_id,
                'status' => $validated['status'],
                'keterangan' => $validated['keterangan'] ?? null,
                'diinput_oleh_user_id' => $request->user()?->id,
            ];

            if ($validated['status'] === 'izin_pulang') {
                $updateData['waktu_pulang'] = $serverNow;
                $updateData['metode_pulang'] = 'izin';
            } else {
                $updateData['metode_datang'] = 'manual';
                $updateData['menit_terlambat'] = 0;
            }

            if ($existing) {
                $existing->update($updateData);
                $record = $existing->fresh();
            } else {
                $record = AbsensiSantri::query()->create([
                    'santri_id' => $santri->id,
                    'tanggal' => $tanggal,
                    ...$updateData,
                ]);
            }

            ActivityLog::record(
                'absensi_santri.manual_input',
                "Input absensi manual ({$validated['status']}) untuk {$santri->nama_lengkap} oleh {$guru->nama}.",
                $record,
                $old,
                $record->only(['status', 'keterangan', 'waktu_pulang', 'diinput_oleh_user_id']),
            );

            return $record;
        });

        return response()->json([
            'message' => "Status {$santri->nama_lengkap} berhasil diperbarui menjadi ".strtoupper(str_replace('_', ' ', $record->status)).'.',
            'data' => [
                'id' => $record->id,
                'santri_id' => $record->santri_id,
                'tanggal' => $record->tanggal->toDateString(),
                'status' => $record->status,
                'keterangan' => $record->keterangan,
            ],
        ]);
    }

    public function markRemainingAlfa(Request $request): JsonResponse
    {
        $guru = $request->user()->guru;
        if (! $guru) {
            return response()->json(['message' => 'Akun guru belum terhubung ke profil guru.'], 422);
        }

        $validated = $request->validate([
            'kelas_id' => ['required', 'integer', 'exists:kelas,id'],
            'tanggal' => ['nullable', 'date', 'before_or_equal:today'],
        ]);

        $kelasId = (int) $validated['kelas_id'];
        if (! $guru->assignedKelasIds()->contains($kelasId)) {
            return response()->json([
                'message' => 'Anda hanya dapat menandai absensi untuk kelas binaan/ajar Anda.',
            ], 403);
        }

        $tanggal = $validated['tanggal'] ?? Carbon::today()->toDateString();

        $santris = Santri::query()
            ->where('kelas_id', $kelasId)
            ->where('status_aktif', true)
            ->get(['id', 'kelas_id']);

        $existingIds = AbsensiSantri::query()
            ->whereDate('tanggal', $tanggal)
            ->whereIn('santri_id', $santris->pluck('id'))
            ->pluck('santri_id');

        $remaining = $santris->whereNotIn('id', $existingIds)->values();

        $count = DB::transaction(function () use ($request, $remaining, $guru, $kelasId, $tanggal) {
            $marked = 0;
            foreach ($remaining as $santri) {
                AbsensiSantri::query()->create([
                    'santri_id' => $santri->id,
                    'kelas_id' => $santri->kelas_id,
                    'tanggal' => $tanggal,
                    'status' => 'alfa',
                    'metode_datang' => 'manual',
                    'keterangan' => 'Tidak melakukan scan / ditandai alfa oleh guru',
                    'diinput_oleh_user_id' => $request->user()?->id,
                ]);
                $marked++;
            }

            if ($marked > 0) {
                ActivityLog::record(
                    'absensi_santri.mark_remaining_alfa',
                    "Menandai {$marked} santri belum scan sebagai alfa oleh {$guru->nama}.",
                    null,
                    null,
                    ['kelas_id' => $kelasId, 'tanggal' => $tanggal, 'marked_count' => $marked],
                );
            }

            return $marked;
        });

        return response()->json([
            'message' => $count > 0
                ? "{$count} santri yang belum scan berhasil ditandai ALFA."
                : 'Semua santri pada kelas ini sudah memiliki catatan absensi.',
            'data' => [
                'marked_count' => $count,
            ],
        ]);
    }
}
