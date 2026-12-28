<?php

namespace App\Http\Controllers\Api\V1\Guru;

use App\Http\Controllers\Controller;
use App\Models\AbsensiGuru;
use App\Models\ActivityLog;
use App\Models\PengaturanSistem;
use App\Services\GeoDistanceService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class GuruAttendanceController extends Controller
{
    public function today(Request $request): JsonResponse
    {
        $guru = $request->user()->guru;
        if (! $guru) {
            return response()->json(['message' => 'Akun guru belum terhubung ke profil guru.'], 422);
        }

        $setting = PengaturanSistem::current();
        $todayStr = Carbon::today()->toDateString();
        $record = AbsensiGuru::query()
            ->where('guru_id', $guru->id)
            ->whereDate('tanggal', $todayStr)
            ->first();

        $history = AbsensiGuru::query()
            ->where('guru_id', $guru->id)
            ->orderByDesc('tanggal')
            ->limit(10)
            ->get()
            ->map(fn (AbsensiGuru $a) => $this->formatRecord($a))
            ->values();

        return response()->json([
            'data' => [
                'tanggal' => $todayStr,
                'server_time' => now()->toIso8601String(),
                'pengaturan' => $setting ? [
                    'nama_pondok' => $setting->nama_pondok,
                    'latitude' => (float) $setting->latitude,
                    'longitude' => (float) $setting->longitude,
                    'radius_meter' => (int) $setting->radius_meter,
                    'jam_masuk' => substr((string) $setting->jam_masuk, 0, 5),
                    'jam_pulang' => substr((string) $setting->jam_pulang, 0, 5),
                    'batas_keterlambatan_menit' => (int) $setting->batas_keterlambatan_menit,
                ] : null,
                'today' => $record ? $this->formatRecord($record) : null,
                'history' => $history,
            ],
        ]);
    }

    public function checkIn(Request $request, GeoDistanceService $geo): JsonResponse
    {
        $guru = $request->user()->guru;
        if (! $guru) {
            return response()->json(['message' => 'Akun guru belum terhubung ke profil guru.'], 422);
        }

        $validated = $request->validate([
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'foto' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
        ]);

        $setting = PengaturanSistem::current();
        if (! $setting) {
            return response()->json(['message' => 'Pengaturan lokasi GPS pondok belum dikonfigurasi.'], 422);
        }

        $distance = $geo->distanceInMeters(
            (float) $validated['latitude'],
            (float) $validated['longitude'],
            (float) $setting->latitude,
            (float) $setting->longitude,
        );

        if ($distance > $setting->radius_meter) {
            return response()->json([
                'message' => "Absensi ditolak: jarak Anda ({$distance} m) di luar radius pondok ({$setting->radius_meter} m).",
                'distance_meter' => $distance,
                'radius_meter' => (int) $setting->radius_meter,
            ], 422);
        }

        $serverNow = now();
        $todayStr = $serverNow->toDateString();

        $existing = AbsensiGuru::query()
            ->where('guru_id', $guru->id)
            ->whereDate('tanggal', $todayStr)
            ->first();

        if ($existing && $existing->waktu_masuk !== null) {
            return response()->json([
                'message' => 'Anda sudah melakukan absensi masuk hari ini pada pukul '.$existing->waktu_masuk->format('H:i').'.',
            ], 422);
        }

        // Hitung keterlambatan berdasarkan waktu server
        $deadline = Carbon::createFromFormat('Y-m-d H:i:s', "{$todayStr} {$setting->jam_masuk}")
            ->addMinutes((int) $setting->batas_keterlambatan_menit);

        $isLate = $serverNow->greaterThan($deadline);
        $menitTerlambat = $isLate
            ? (int) Carbon::createFromFormat('Y-m-d H:i:s', "{$todayStr} {$setting->jam_masuk}")->diffInMinutes($serverNow)
            : 0;
        $status = $isLate ? 'terlambat' : 'hadir';

        $record = DB::transaction(function () use ($request, $guru, $existing, $todayStr, $serverNow, $status, $menitTerlambat, $validated, $distance) {
            $path = $request->file('foto')->store('selfies/guru/'.$serverNow->format('Y-m'), 'local');

            if ($existing) {
                $existing->update([
                    'waktu_masuk' => $serverNow,
                    'status' => $status,
                    'menit_terlambat' => $menitTerlambat,
                    'lat_masuk' => $validated['latitude'],
                    'lng_masuk' => $validated['longitude'],
                    'jarak_masuk_meter' => $distance,
                    'foto_masuk' => $path,
                ]);
                $record = $existing->fresh();
            } else {
                $record = AbsensiGuru::query()->create([
                    'guru_id' => $guru->id,
                    'tanggal' => $todayStr,
                    'waktu_masuk' => $serverNow,
                    'status' => $status,
                    'menit_terlambat' => $menitTerlambat,
                    'lat_masuk' => $validated['latitude'],
                    'lng_masuk' => $validated['longitude'],
                    'jarak_masuk_meter' => $distance,
                    'foto_masuk' => $path,
                ]);
            }

            ActivityLog::record(
                'absensi_guru.check_in',
                "Guru {$guru->nama} absen masuk ({$status}, jarak {$distance} m).",
                $record,
                null,
                ['waktu_masuk' => $serverNow->toIso8601String(), 'status' => $status, 'jarak_meter' => $distance],
            );

            return $record;
        });

        return response()->json([
            'message' => $isLate
                ? "Absensi masuk tercatat (Terlambat {$menitTerlambat} menit)."
                : 'Absensi masuk berhasil dicatat.',
            'data' => $this->formatRecord($record),
        ]);
    }

    public function checkOut(Request $request, GeoDistanceService $geo): JsonResponse
    {
        $guru = $request->user()->guru;
        if (! $guru) {
            return response()->json(['message' => 'Akun guru belum terhubung ke profil guru.'], 422);
        }

        $validated = $request->validate([
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'foto' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
        ]);

        $setting = PengaturanSistem::current();
        if (! $setting) {
            return response()->json(['message' => 'Pengaturan lokasi GPS pondok belum dikonfigurasi.'], 422);
        }

        $distance = $geo->distanceInMeters(
            (float) $validated['latitude'],
            (float) $validated['longitude'],
            (float) $setting->latitude,
            (float) $setting->longitude,
        );

        if ($distance > $setting->radius_meter) {
            return response()->json([
                'message' => "Absensi pulang ditolak: jarak Anda ({$distance} m) di luar radius pondok ({$setting->radius_meter} m).",
                'distance_meter' => $distance,
                'radius_meter' => (int) $setting->radius_meter,
            ], 422);
        }

        $serverNow = now();
        $todayStr = $serverNow->toDateString();

        $record = AbsensiGuru::query()
            ->where('guru_id', $guru->id)
            ->whereDate('tanggal', $todayStr)
            ->first();

        if (! $record || $record->waktu_masuk === null) {
            return response()->json([
                'message' => 'Anda belum melakukan absensi masuk hari ini.',
            ], 422);
        }

        if ($record->waktu_pulang !== null) {
            return response()->json([
                'message' => 'Anda sudah melakukan absensi pulang hari ini pada pukul '.$record->waktu_pulang->format('H:i').'.',
            ], 422);
        }

        DB::transaction(function () use ($request, $guru, $record, $serverNow, $validated, $distance) {
            $path = $request->file('foto')->store('selfies/guru/'.$serverNow->format('Y-m'), 'local');

            $record->update([
                'waktu_pulang' => $serverNow,
                'lat_pulang' => $validated['latitude'],
                'lng_pulang' => $validated['longitude'],
                'jarak_pulang_meter' => $distance,
                'foto_pulang' => $path,
            ]);

            ActivityLog::record(
                'absensi_guru.check_out',
                "Guru {$guru->nama} absen pulang (jarak {$distance} m).",
                $record,
                null,
                ['waktu_pulang' => $serverNow->toIso8601String(), 'jarak_meter' => $distance],
            );
        });

        return response()->json([
            'message' => 'Absensi pulang berhasil dicatat.',
            'data' => $this->formatRecord($record->fresh()),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function formatRecord(AbsensiGuru $a): array
    {
        return [
            'id' => $a->id,
            'tanggal' => $a->tanggal->toDateString(),
            'status' => $a->status,
            'waktu_masuk' => $a->waktu_masuk?->format('H:i:s'),
            'waktu_pulang' => $a->waktu_pulang?->format('H:i:s'),
            'menit_terlambat' => (int) $a->menit_terlambat,
            'jarak_masuk_meter' => $a->jarak_masuk_meter,
            'jarak_pulang_meter' => $a->jarak_pulang_meter,
            'foto_masuk_url' => $a->foto_masuk ? "/api/v1/media/absensi-guru/{$a->id}/masuk" : null,
            'foto_pulang_url' => $a->foto_pulang ? "/api/v1/media/absensi-guru/{$a->id}/pulang" : null,
            'keterangan' => $a->keterangan,
        ];
    }
}
