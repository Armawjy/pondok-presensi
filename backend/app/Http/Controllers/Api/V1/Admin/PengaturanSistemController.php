<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\PengaturanSistem;
use App\Support\IndonesianDay;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PengaturanSistemController extends Controller
{
    public function show(): JsonResponse
    {
        $setting = PengaturanSistem::current();

        return response()->json([
            'data' => $setting ? $this->format($setting) : null,
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nama_pondok' => ['required', 'string', 'max:150'],
            'alamat_pondok' => ['required', 'string', 'max:1000'],
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'radius_meter' => ['required', 'integer', 'min:10', 'max:5000'],
            'jam_masuk' => ['required', 'date_format:H:i'],
            'jam_pulang' => ['required', 'date_format:H:i', 'after:jam_masuk'],
            'batas_keterlambatan_menit' => ['required', 'integer', 'min:0', 'max:180'],
            'hari_aktif' => ['required', 'array', 'min:1'],
            'hari_aktif.*' => [Rule::in(IndonesianDay::VALID_DAYS)],
        ]);

        $setting = PengaturanSistem::current();
        $old = $setting ? $this->format($setting) : null;

        $payload = [
            ...$validated,
            'jam_masuk' => $validated['jam_masuk'].':00',
            'jam_pulang' => $validated['jam_pulang'].':00',
            'hari_aktif' => array_values(array_unique($validated['hari_aktif'])),
        ];

        if ($setting) {
            $setting->update($payload);
        } else {
            $setting = PengaturanSistem::query()->create($payload);
        }

        $new = $this->format($setting->fresh());
        ActivityLog::record('pengaturan.updated', 'Memperbarui pengaturan sistem pondok pesantren.', $setting, $old, $new);

        return response()->json([
            'message' => 'Pengaturan sistem berhasil disimpan.',
            'data' => $new,
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function format(PengaturanSistem $setting): array
    {
        return [
            'id' => $setting->id,
            'nama_pondok' => $setting->nama_pondok,
            'alamat_pondok' => $setting->alamat_pondok,
            'latitude' => (float) $setting->latitude,
            'longitude' => (float) $setting->longitude,
            'radius_meter' => (int) $setting->radius_meter,
            'jam_masuk' => substr((string) $setting->jam_masuk, 0, 5),
            'jam_pulang' => substr((string) $setting->jam_pulang, 0, 5),
            'batas_keterlambatan_menit' => (int) $setting->batas_keterlambatan_menit,
            'hari_aktif' => $setting->hari_aktif ?? [],
            'updated_at' => $setting->updated_at?->toIso8601String(),
        ];
    }
}
