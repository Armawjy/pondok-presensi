<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\JadwalIbadah;
use App\Models\JadwalIbadahHistory;
use App\Support\IndonesianDay;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class JadwalIbadahController extends Controller
{
    public function index(): JsonResponse
    {
        $items = JadwalIbadah::query()
            ->with(['kelas:id,kode,nama,kelompok_gender', 'updater:id,name'])
            ->withCount('histories')
            ->orderBy('jam_mulai')
            ->get()
            ->map(fn (JadwalIbadah $ji) => $this->format($ji))
            ->values();

        return response()->json(['data' => $items]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nama_kegiatan' => ['required', Rule::in(['Sholat Dhuha', 'Sholat Dzuhur'])],
            'hari' => ['required', 'array', 'min:1'],
            'hari.*' => [Rule::in(IndonesianDay::VALID_DAYS)],
            'jam_mulai' => ['required', 'date_format:H:i'],
            'jam_selesai' => ['required', 'date_format:H:i', 'after:jam_mulai'],
            'status_aktif' => ['sometimes', 'boolean'],
            'keterangan' => ['nullable', 'string', 'max:1000'],
            'kelas_ids' => ['required', 'array', 'min:1'],
            'kelas_ids.*' => ['integer', 'exists:kelas,id'],
            'catatan' => ['nullable', 'string', 'max:500'],
        ]);

        $jadwal = DB::transaction(function () use ($request, $validated) {
            $hari = array_values(array_unique($validated['hari']));

            $jadwal = JadwalIbadah::query()->create([
                'nama_kegiatan' => $validated['nama_kegiatan'],
                'hari' => $hari,
                'jam_mulai' => $validated['jam_mulai'].':00',
                'jam_selesai' => $validated['jam_selesai'].':00',
                'status_aktif' => $validated['status_aktif'] ?? true,
                'keterangan' => $validated['keterangan'] ?? null,
                'created_by' => $request->user()?->id,
                'updated_by' => $request->user()?->id,
            ]);

            $jadwal->kelas()->sync($validated['kelas_ids']);

            $snapshot = $this->snapshot($jadwal->fresh('kelas'));
            JadwalIbadahHistory::query()->create([
                'jadwal_ibadah_id' => $jadwal->id,
                'changed_by' => $request->user()?->id,
                'aksi' => 'created',
                'old_values' => null,
                'new_values' => $snapshot,
                'catatan' => $validated['catatan'] ?? 'Pembuatan jadwal kegiatan ibadah.',
                'created_at' => now(),
            ]);

            ActivityLog::record('jadwal_ibadah.created', "Membuat jadwal ibadah {$jadwal->nama_kegiatan}.", $jadwal, null, $snapshot);

            return $jadwal;
        });

        $jadwal->load(['kelas:id,kode,nama,kelompok_gender', 'updater:id,name'])->loadCount('histories');

        return response()->json([
            'message' => 'Jadwal kegiatan ibadah berhasil ditambahkan.',
            'data' => $this->format($jadwal),
        ], 201);
    }

    public function update(Request $request, JadwalIbadah $jadwalIbadah): JsonResponse
    {
        $validated = $request->validate([
            'nama_kegiatan' => ['required', Rule::in(['Sholat Dhuha', 'Sholat Dzuhur'])],
            'hari' => ['required', 'array', 'min:1'],
            'hari.*' => [Rule::in(IndonesianDay::VALID_DAYS)],
            'jam_mulai' => ['required', 'date_format:H:i'],
            'jam_selesai' => ['required', 'date_format:H:i', 'after:jam_mulai'],
            'status_aktif' => ['sometimes', 'boolean'],
            'keterangan' => ['nullable', 'string', 'max:1000'],
            'kelas_ids' => ['required', 'array', 'min:1'],
            'kelas_ids.*' => ['integer', 'exists:kelas,id'],
            'catatan' => ['nullable', 'string', 'max:500'],
        ]);

        DB::transaction(function () use ($request, $jadwalIbadah, $validated) {
            $old = $this->snapshot($jadwalIbadah->load('kelas'));
            $hari = array_values(array_unique($validated['hari']));

            $jadwalIbadah->update([
                'nama_kegiatan' => $validated['nama_kegiatan'],
                'hari' => $hari,
                'jam_mulai' => $validated['jam_mulai'].':00',
                'jam_selesai' => $validated['jam_selesai'].':00',
                'status_aktif' => $validated['status_aktif'] ?? $jadwalIbadah->status_aktif,
                'keterangan' => $validated['keterangan'] ?? null,
                'updated_by' => $request->user()?->id,
            ]);

            $jadwalIbadah->kelas()->sync($validated['kelas_ids']);
            $new = $this->snapshot($jadwalIbadah->fresh('kelas'));

            JadwalIbadahHistory::query()->create([
                'jadwal_ibadah_id' => $jadwalIbadah->id,
                'changed_by' => $request->user()?->id,
                'aksi' => 'updated',
                'old_values' => $old,
                'new_values' => $new,
                'catatan' => $validated['catatan'] ?? 'Perubahan jadwal kegiatan ibadah.',
                'created_at' => now(),
            ]);

            ActivityLog::record('jadwal_ibadah.updated', "Memperbarui jadwal ibadah {$jadwalIbadah->nama_kegiatan}.", $jadwalIbadah, $old, $new);
        });

        $jadwalIbadah->load(['kelas:id,kode,nama,kelompok_gender', 'updater:id,name'])->loadCount('histories');

        return response()->json([
            'message' => 'Jadwal kegiatan ibadah berhasil diperbarui.',
            'data' => $this->format($jadwalIbadah),
        ]);
    }

    public function toggle(Request $request, JadwalIbadah $jadwalIbadah): JsonResponse
    {
        DB::transaction(function () use ($request, $jadwalIbadah) {
            $old = $this->snapshot($jadwalIbadah->load('kelas'));
            $nextStatus = ! $jadwalIbadah->status_aktif;

            $jadwalIbadah->update([
                'status_aktif' => $nextStatus,
                'updated_by' => $request->user()?->id,
            ]);

            $new = $this->snapshot($jadwalIbadah->fresh('kelas'));
            $aksi = $nextStatus ? 'activated' : 'deactivated';

            JadwalIbadahHistory::query()->create([
                'jadwal_ibadah_id' => $jadwalIbadah->id,
                'changed_by' => $request->user()?->id,
                'aksi' => $aksi,
                'old_values' => $old,
                'new_values' => $new,
                'catatan' => $request->input('catatan') ?: ($nextStatus ? 'Jadwal diaktifkan.' : 'Jadwal dinonaktifkan.'),
                'created_at' => now(),
            ]);

            ActivityLog::record("jadwal_ibadah.{$aksi}", "Mengubah status jadwal ibadah {$jadwalIbadah->nama_kegiatan} menjadi ".($nextStatus ? 'aktif' : 'nonaktif').'.', $jadwalIbadah, $old, $new);
        });

        $jadwalIbadah->load(['kelas:id,kode,nama,kelompok_gender', 'updater:id,name'])->loadCount('histories');

        return response()->json([
            'message' => 'Status jadwal ibadah berhasil diperbarui.',
            'data' => $this->format($jadwalIbadah),
        ]);
    }

    public function histories(JadwalIbadah $jadwalIbadah): JsonResponse
    {
        $items = $jadwalIbadah->histories()
            ->with('changedBy:id,name')
            ->get()
            ->map(fn (JadwalIbadahHistory $h) => [
                'id' => $h->id,
                'aksi' => $h->aksi,
                'changed_by' => $h->changedBy?->name ?? 'Sistem',
                'old_values' => $h->old_values,
                'new_values' => $h->new_values,
                'catatan' => $h->catatan,
                'created_at' => $h->created_at?->toIso8601String(),
            ])->values();

        return response()->json(['data' => $items]);
    }

    public function destroy(JadwalIbadah $jadwalIbadah): JsonResponse
    {
        if ($jadwalIbadah->presensiIbadahs()->exists()) {
            return response()->json([
                'message' => 'Jadwal sudah memiliki riwayat presensi ibadah. Nonaktifkan jadwal daripada menghapusnya.',
            ], 422);
        }

        $jadwalIbadah->delete();
        ActivityLog::record('jadwal_ibadah.deleted', "Menghapus jadwal ibadah {$jadwalIbadah->nama_kegiatan}.", $jadwalIbadah);

        return response()->json([
            'message' => 'Jadwal kegiatan ibadah berhasil dihapus.',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function snapshot(JadwalIbadah $ji): array
    {
        return [
            'nama_kegiatan' => $ji->nama_kegiatan,
            'hari' => $ji->hari,
            'jam_mulai' => substr((string) $ji->jam_mulai, 0, 5),
            'jam_selesai' => substr((string) $ji->jam_selesai, 0, 5),
            'status_aktif' => (bool) $ji->status_aktif,
            'keterangan' => $ji->keterangan,
            'kelas' => $ji->kelas->pluck('nama')->values()->all(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function format(JadwalIbadah $ji): array
    {
        return [
            'id' => $ji->id,
            'nama_kegiatan' => $ji->nama_kegiatan,
            'hari' => $ji->hari ?? [],
            'jam_mulai' => substr((string) $ji->jam_mulai, 0, 5),
            'jam_selesai' => substr((string) $ji->jam_selesai, 0, 5),
            'status_aktif' => (bool) $ji->status_aktif,
            'keterangan' => $ji->keterangan,
            'kelas' => $ji->kelas->map(fn ($k) => [
                'id' => $k->id,
                'kode' => $k->kode,
                'nama' => $k->nama,
                'kelompok_gender' => $k->kelompok_gender,
            ])->values(),
            'updated_by' => $ji->updater?->name,
            'histories_count' => (int) ($ji->histories_count ?? 0),
            'updated_at' => $ji->updated_at?->toIso8601String(),
        ];
    }
}
