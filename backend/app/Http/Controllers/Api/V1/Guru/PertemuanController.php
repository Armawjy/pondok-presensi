<?php

namespace App\Http\Controllers\Api\V1\Guru;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Jadwal;
use App\Models\PertemuanPelajaran;
use App\Models\PresensiPertemuan;
use App\Models\QrToken;
use App\Models\Santri;
use App\Models\Semester;
use App\Services\PertemuanAttendanceService;
use App\Support\IndonesianDay;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class PertemuanController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $guru = $request->user()->guru;
        if (! $guru) {
            return response()->json(['message' => 'Akun guru belum terhubung ke profil guru.'], 422);
        }

        $semesters = Semester::query()
            ->with('tahunAjaran:id,nama')
            ->orderByDesc('is_active')
            ->orderByDesc('tanggal_mulai')
            ->orderByDesc('id')
            ->get();

        $activeSemester = $semesters->firstWhere('is_active', true) ?? $semesters->first();
        $selectedSemesterId = $request->filled('semester_id')
            ? (int) $request->query('semester_id')
            : $activeSemester?->id;

        $today = Carbon::today()->toDateString();

        $jadwals = Jadwal::query()
            ->where('guru_id', $guru->id)
            ->where('is_active', true)
            ->when($selectedSemesterId, fn ($q) => $q->where('semester_id', $selectedSemesterId))
            ->with([
                'mataPelajaran:id,kode,nama',
                'kelas:id,kode,nama,kelompok_gender',
                'tahunAjaran:id,nama',
                'semester:id,nama',
            ])
            ->withCount([
                'pertemuanPelajarans as terlaksana_count' => fn ($q) => $q->when(
                    $selectedSemesterId,
                    fn ($sq) => $sq->where('semester_id', $selectedSemesterId),
                ),
            ])
            ->orderByRaw("FIELD(hari, 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'ahad')")
            ->orderBy('jam_mulai')
            ->get();

        $santriCountsByKelas = Santri::query()
            ->whereIn('kelas_id', $jadwals->pluck('kelas_id'))
            ->where('status_aktif', true)
            ->selectRaw('kelas_id, count(*) as total')
            ->groupBy('kelas_id')
            ->pluck('total', 'kelas_id');

        $todayMap = PertemuanPelajaran::query()
            ->where('guru_id', $guru->id)
            ->whereDate('tanggal', $today)
            ->whereIn('jadwal_id', $jadwals->pluck('id'))
            ->pluck('id', 'jadwal_id');

        $jadwalFilterId = $request->filled('jadwal_id') ? (int) $request->query('jadwal_id') : null;

        $pertemuans = PertemuanPelajaran::query()
            ->where('guru_id', $guru->id)
            ->when($selectedSemesterId, fn ($q) => $q->where('semester_id', $selectedSemesterId))
            ->when($jadwalFilterId, fn ($q) => $q->where('jadwal_id', $jadwalFilterId))
            ->with([
                'mataPelajaran:id,kode,nama',
                'kelas:id,kode,nama',
                'semester:id,nama',
                'tahunAjaran:id,nama',
                'jadwal:id,hari,jam_mulai,jam_selesai,target_pertemuan',
                'presensis:id,pertemuan_pelajaran_id,status',
            ])
            ->orderByDesc('tanggal')
            ->orderByDesc('id')
            ->limit(50)
            ->get();

        PertemuanAttendanceService::syncMany($pertemuans);
        $pertemuans->load('presensis:id,pertemuan_pelajaran_id,status');

        $otherSemesterCount = Jadwal::query()
            ->where('guru_id', $guru->id)
            ->where('is_active', true)
            ->when($selectedSemesterId, fn ($q) => $q->where('semester_id', '!=', $selectedSemesterId))
            ->count();

        return response()->json([
            'data' => [
                'hari_ini' => $today,
                'hari_ini_label' => IndonesianDay::label(IndonesianDay::fromCarbon(Carbon::today())),
                'selected_semester_id' => $selectedSemesterId,
                'other_semester_jadwal_count' => $otherSemesterCount,
                'semesters' => $semesters->map(fn (Semester $s) => [
                    'id' => $s->id,
                    'nama' => $s->nama,
                    'tahun_ajaran' => $s->tahunAjaran?->nama ?? '-',
                    'is_active' => (bool) $s->is_active,
                    'label' => trim($s->nama.' '.($s->tahunAjaran?->nama ?? '')),
                ])->values(),
                'jadwals' => $jadwals->map(function (Jadwal $j) use ($todayMap, $santriCountsByKelas) {
                    $target = (int) ($j->target_pertemuan ?: 16);
                    $terlaksana = (int) ($j->terlaksana_count ?? 0);

                    return [
                        'id' => $j->id,
                        'mata_pelajaran' => $j->mataPelajaran?->nama ?? '-',
                        'kode_mapel' => $j->mataPelajaran?->kode ?? '-',
                        'kelas_id' => $j->kelas_id,
                        'kelas' => $j->kelas?->nama ?? '-',
                        'jumlah_santri' => (int) ($santriCountsByKelas->get($j->kelas_id) ?? 0),
                        'hari' => $j->hari,
                        'hari_label' => IndonesianDay::label($j->hari),
                        'jam_mulai' => substr((string) $j->jam_mulai, 0, 5),
                        'jam_selesai' => substr((string) $j->jam_selesai, 0, 5),
                        'semester' => $j->semester?->nama ?? '-',
                        'tahun_ajaran' => $j->tahunAjaran?->nama ?? '-',
                        'target_pertemuan' => $target,
                        'terlaksana_count' => $terlaksana,
                        'progres_persen' => $target > 0 ? min(100, round(($terlaksana / $target) * 100, 1)) : 0,
                        'today_pertemuan_id' => $todayMap->get($j->id),
                    ];
                })->values(),
                'pertemuans' => $pertemuans->map(function (PertemuanPelajaran $p) {
                    $pres = $p->presensis;

                    return [
                        'id' => $p->id,
                        'jadwal_id' => $p->jadwal_id,
                        'pertemuan_ke' => $p->pertemuan_ke,
                        'target_pertemuan' => (int) ($p->jadwal?->target_pertemuan ?: 16),
                        'tanggal' => $p->tanggal->toDateString(),
                        'hari_label' => IndonesianDay::label(IndonesianDay::fromCarbon($p->tanggal)),
                        'jam_mulai_aktual' => $p->jam_mulai_aktual ? substr((string) $p->jam_mulai_aktual, 0, 5) : null,
                        'jam_selesai_aktual' => $p->jam_selesai_aktual ? substr((string) $p->jam_selesai_aktual, 0, 5) : null,
                        'mata_pelajaran' => $p->mataPelajaran?->nama ?? '-',
                        'kelas' => $p->kelas?->nama ?? '-',
                        'semester' => $p->semester?->nama ?? '-',
                        'materi' => $p->materi,
                        'catatan' => $p->catatan,
                        'status' => $p->status,
                        'rekap' => [
                            'hadir' => $pres->where('status', 'hadir')->count(),
                            'terlambat' => $pres->where('status', 'terlambat')->count(),
                            'sakit' => $pres->where('status', 'sakit')->count(),
                            'izin' => $pres->where('status', 'izin')->count(),
                            'alfa' => $pres->where('status', 'alfa')->count(),
                            'total_tercatat' => $pres->count(),
                        ],
                    ];
                })->values(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $guru = $request->user()->guru;
        if (! $guru) {
            return response()->json(['message' => 'Akun guru belum terhubung ke profil guru.'], 422);
        }

        $validated = $request->validate([
            'jadwal_id' => ['required', 'integer', 'exists:jadwals,id'],
            'tanggal' => ['nullable', 'date', 'before_or_equal:today'],
            'materi' => ['required', 'string', 'max:255'],
            'catatan' => ['nullable', 'string', 'max:1000'],
            'batas_tepat_waktu_menit' => ['nullable', 'integer', 'min:1', 'max:30'],
            'batas_alfa_menit' => ['nullable', 'integer', 'min:1', 'max:60', 'gte:batas_tepat_waktu_menit'],
        ]);

        $jadwal = Jadwal::query()->with(['mataPelajaran:id,nama', 'kelas:id,nama'])->findOrFail($validated['jadwal_id']);

        if ((int) $jadwal->guru_id !== (int) $guru->id) {
            return response()->json([
                'message' => 'Anda tidak memiliki hak membuat pertemuan untuk jadwal guru lain.',
            ], 403);
        }

        if (! $jadwal->is_active) {
            return response()->json([
                'message' => 'Jadwal pelajaran ini sedang nonaktif.',
            ], 422);
        }

        $tanggal = $validated['tanggal'] ?? Carbon::today()->toDateString();

        $exists = PertemuanPelajaran::query()
            ->where('jadwal_id', $jadwal->id)
            ->whereDate('tanggal', $tanggal)
            ->exists();

        if ($exists) {
            return response()->json([
                'message' => 'Pertemuan untuk jadwal ini pada tanggal tersebut sudah dibuat.',
            ], 422);
        }

        $batasTepatWaktu = (int) ($validated['batas_tepat_waktu_menit'] ?? 2);
        $batasAlfa = (int) ($validated['batas_alfa_menit'] ?? 5);
        if ($batasAlfa < $batasTepatWaktu) {
            $batasAlfa = $batasTepatWaktu;
        }
        $now = now();

        $pertemuan = DB::transaction(function () use ($jadwal, $guru, $tanggal, $validated, $batasTepatWaktu, $batasAlfa, $now) {
            $nextNumber = ((int) PertemuanPelajaran::query()
                ->where('jadwal_id', $jadwal->id)
                ->where('semester_id', $jadwal->semester_id)
                ->lockForUpdate()
                ->max('pertemuan_ke')) + 1;

            return PertemuanPelajaran::query()->create([
                'jadwal_id' => $jadwal->id,
                'guru_id' => $guru->id,
                'kelas_id' => $jadwal->kelas_id,
                'mata_pelajaran_id' => $jadwal->mata_pelajaran_id,
                'tahun_ajaran_id' => $jadwal->tahun_ajaran_id,
                'semester_id' => $jadwal->semester_id,
                'pertemuan_ke' => $nextNumber,
                'tanggal' => $tanggal,
                'jam_mulai_aktual' => $now->format('H:i:s'),
                'batas_tepat_waktu_menit' => $batasTepatWaktu,
                'batas_alfa_menit' => $batasAlfa,
                'batas_alfa_at' => $now->copy()->addMinutes($batasAlfa),
                'materi' => trim($validated['materi']),
                'catatan' => isset($validated['catatan']) ? trim((string) $validated['catatan']) : null,
                'status' => 'berlangsung',
            ]);
        });

        // Auto-sync approved santri leave immediately on session start
        PertemuanAttendanceService::syncAutoStatus($pertemuan);

        ActivityLog::record(
            'pertemuan.created',
            "Memulai pertemuan ke-{$pertemuan->pertemuan_ke} {$jadwal->mataPelajaran?->nama} di {$jadwal->kelas?->nama} ({$tanggal}).",
            $pertemuan,
        );

        return response()->json([
            'message' => "Pertemuan ke-{$pertemuan->pertemuan_ke} berhasil dimulai. Batas scan QR: {$batasAlfa} menit.",
            'data' => $this->buildDetail($pertemuan),
        ], 201);
    }

    public function show(Request $request, PertemuanPelajaran $pertemuan): JsonResponse
    {
        $guru = $request->user()->guru;
        if (! $guru || (int) $pertemuan->guru_id !== (int) $guru->id) {
            return response()->json(['message' => 'Anda tidak memiliki akses ke pertemuan ini.'], 403);
        }

        return response()->json([
            'data' => $this->buildDetail($pertemuan),
        ]);
    }

    public function update(Request $request, PertemuanPelajaran $pertemuan): JsonResponse
    {
        $guru = $request->user()->guru;
        if (! $guru || (int) $pertemuan->guru_id !== (int) $guru->id) {
            return response()->json(['message' => 'Anda tidak memiliki akses untuk mengubah pertemuan ini.'], 403);
        }

        $validated = $request->validate([
            'materi' => ['sometimes', 'required', 'string', 'max:255'],
            'catatan' => ['nullable', 'string', 'max:1000'],
            'status' => ['sometimes', Rule::in(['berlangsung', 'selesai'])],
        ]);

        $updates = [];
        if (array_key_exists('materi', $validated)) {
            $updates['materi'] = trim($validated['materi']);
        }
        if (array_key_exists('catatan', $validated)) {
            $updates['catatan'] = $validated['catatan'] !== null ? trim((string) $validated['catatan']) : null;
        }
        if (array_key_exists('status', $validated)) {
            $updates['status'] = $validated['status'];
            if ($validated['status'] === 'selesai' && ! $pertemuan->jam_selesai_aktual) {
                $updates['jam_selesai_aktual'] = now()->format('H:i:s');
            }
        }

        $pertemuan->update($updates);
        ActivityLog::record(
            'pertemuan.updated',
            "Memperbarui jurnal pertemuan ke-{$pertemuan->pertemuan_ke} (#{$pertemuan->id}).",
            $pertemuan,
        );

        return response()->json([
            'message' => ($updates['status'] ?? null) === 'selesai'
                ? 'Pertemuan berhasil diselesaikan.'
                : 'Jurnal pertemuan berhasil diperbarui.',
            'data' => $this->buildDetail($pertemuan),
        ]);
    }

    public function scanQr(Request $request, PertemuanPelajaran $pertemuan): JsonResponse
    {
        $guru = $request->user()->guru;
        if (! $guru || (int) $pertemuan->guru_id !== (int) $guru->id) {
            return response()->json(['message' => 'Anda tidak memiliki akses presensi pada pertemuan ini.'], 403);
        }

        $validated = $request->validate([
            'token' => ['required', 'string', 'max:200'],
        ]);

        // Ensure approved leaves and auto-alfa after scan window are synced first
        PertemuanAttendanceService::syncAutoStatus($pertemuan);

        $now = now();
        $batasAlfaMenit = (int) ($pertemuan->batas_alfa_menit ?: 5);
        if ($pertemuan->batas_alfa_at !== null && $now->greaterThanOrEqualTo($pertemuan->batas_alfa_at)) {
            return response()->json([
                'message' => "Batas waktu scan QR ({$batasAlfaMenit} menit) sudah berakhir. Santri yang belum scan otomatis tercatat ALFA.",
            ], 422);
        }

        $qrToken = QrToken::query()
            ->where('token', trim($validated['token']))
            ->where('is_active', true)
            ->with(['santri.kelas:id,nama'])
            ->first();

        if (! $qrToken || ($qrToken->expires_at && $qrToken->expires_at->isPast())) {
            return response()->json(['message' => 'QR Code tidak valid atau sudah tidak aktif.'], 422);
        }

        $santri = $qrToken->santri;
        if (! $santri || ! $santri->status_aktif) {
            return response()->json(['message' => 'Data santri tidak ditemukan atau nonaktif.'], 422);
        }

        if ((int) $santri->kelas_id !== (int) $pertemuan->kelas_id) {
            return response()->json([
                'message' => "Santri {$santri->nama_lengkap} bukan anggota kelas pada pertemuan ini.",
            ], 403);
        }

        $alreadyExists = PresensiPertemuan::query()
            ->where('pertemuan_pelajaran_id', $pertemuan->id)
            ->where('santri_id', $santri->id)
            ->exists();

        if ($alreadyExists) {
            return response()->json([
                'message' => "Santri {$santri->nama_lengkap} sudah dipresensi pada pertemuan ini.",
            ], 422);
        }

        $batasTepatWaktuMenit = (int) ($pertemuan->batas_tepat_waktu_menit ?: 2);
        $status = 'hadir';
        $keterangan = 'Tepat waktu (Scan QR)';

        if ($pertemuan->created_at) {
            $batasTepatWaktuAt = $pertemuan->created_at->copy()->addMinutes($batasTepatWaktuMenit);
            if ($now->greaterThan($batasTepatWaktuAt)) {
                $status = 'terlambat';
                $diffSec = (int) $batasTepatWaktuAt->diffInSeconds($now);
                $menit = intdiv($diffSec, 60);
                $detik = $diffSec % 60;
                $scanTime = $now->format('H:i:s');
                if ($menit > 0 && $detik > 0) {
                    $keterangan = "Terlambat {$menit} menit {$detik} detik (Scan {$scanTime})";
                } elseif ($menit > 0) {
                    $keterangan = "Terlambat {$menit} menit (Scan {$scanTime})";
                } else {
                    $keterangan = "Terlambat {$detik} detik (Scan {$scanTime})";
                }
            }
        }

        $record = DB::transaction(fn () => PresensiPertemuan::query()->create([
            'pertemuan_pelajaran_id' => $pertemuan->id,
            'santri_id' => $santri->id,
            'guru_id' => $guru->id,
            'status' => $status,
            'waktu_presensi' => $now->format('H:i:s'),
            'metode_presensi' => 'qr',
            'keterangan' => $keterangan,
        ]));

        ActivityLog::record(
            'presensi_pertemuan.qr',
            "Scan QR {$santri->nama_lengkap} pada pertemuan ke-{$pertemuan->pertemuan_ke} ({$status}).",
            $record,
        );

        return response()->json([
            'message' => $status === 'terlambat'
                ? "{$santri->nama_lengkap} tercatat TERLAMBAT — {$keterangan}"
                : "{$santri->nama_lengkap} tercatat HADIR tepat waktu (Scan {$now->format('H:i:s')}).",
            'data' => [
                'santri' => [
                    'id' => $santri->id,
                    'nis' => $santri->nis,
                    'nama_lengkap' => $santri->nama_lengkap,
                    'kelas' => $santri->kelas?->nama ?? '-',
                ],
                'status' => $record->status,
                'waktu_presensi' => $now->format('H:i:s'),
                'keterangan' => $record->keterangan,
            ],
        ]);
    }

    public function manualInput(Request $request, PertemuanPelajaran $pertemuan): JsonResponse
    {
        $guru = $request->user()->guru;
        if (! $guru || (int) $pertemuan->guru_id !== (int) $guru->id) {
            return response()->json(['message' => 'Anda tidak memiliki akses presensi pada pertemuan ini.'], 403);
        }

        $validated = $request->validate([
            'santri_id' => ['required', 'integer', 'exists:santris,id'],
            'status' => ['required', Rule::in(['hadir', 'terlambat', 'sakit', 'izin', 'alfa'])],
            'keterangan' => ['nullable', 'string', 'max:255'],
        ]);

        $santri = Santri::query()->findOrFail($validated['santri_id']);
        if ((int) $santri->kelas_id !== (int) $pertemuan->kelas_id) {
            return response()->json([
                'message' => "Santri {$santri->nama_lengkap} bukan anggota kelas pada pertemuan ini.",
            ], 403);
        }

        $existing = PresensiPertemuan::query()
            ->where('pertemuan_pelajaran_id', $pertemuan->id)
            ->where('santri_id', $santri->id)
            ->first();

        $waktu = in_array($validated['status'], ['hadir', 'terlambat'], true)
            ? ($existing?->waktu_presensi ?? now()->format('H:i:s'))
            : null;

        $record = DB::transaction(fn () => PresensiPertemuan::query()->updateOrCreate(
            [
                'pertemuan_pelajaran_id' => $pertemuan->id,
                'santri_id' => $santri->id,
            ],
            [
                'guru_id' => $guru->id,
                'status' => $validated['status'],
                'waktu_presensi' => $waktu,
                'metode_presensi' => 'manual',
                'keterangan' => isset($validated['keterangan']) && trim((string) $validated['keterangan']) !== ''
                    ? trim((string) $validated['keterangan'])
                    : null,
            ],
        ));

        ActivityLog::record(
            'presensi_pertemuan.manual',
            "Input manual {$santri->nama_lengkap} pada pertemuan ke-{$pertemuan->pertemuan_ke} ({$validated['status']}).",
            $record,
        );

        return response()->json([
            'message' => "Status {$santri->nama_lengkap} disimpan sebagai ".strtoupper($validated['status']).'.',
            'data' => [
                'id' => $record->id,
                'santri_id' => $record->santri_id,
                'status' => $record->status,
                'waktu_presensi' => $record->waktu_presensi ? substr((string) $record->waktu_presensi, 0, 5) : null,
                'metode_presensi' => $record->metode_presensi,
                'keterangan' => $record->keterangan,
            ],
        ]);
    }

    public function hadirSemua(Request $request, PertemuanPelajaran $pertemuan): JsonResponse
    {
        $guru = $request->user()->guru;
        if (! $guru || (int) $pertemuan->guru_id !== (int) $guru->id) {
            return response()->json(['message' => 'Anda tidak memiliki akses presensi pada pertemuan ini.'], 403);
        }

        $count = DB::transaction(function () use ($pertemuan, $guru) {
            $santriIds = Santri::query()
                ->where('kelas_id', $pertemuan->kelas_id)
                ->where('status_aktif', true)
                ->pluck('id');

            $existingIds = PresensiPertemuan::query()
                ->where('pertemuan_pelajaran_id', $pertemuan->id)
                ->pluck('santri_id');

            $missingIds = $santriIds->diff($existingIds)->values();
            $nowTime = now()->format('H:i:s');
            $timestamp = now();

            $rows = $missingIds->map(fn ($santriId) => [
                'pertemuan_pelajaran_id' => $pertemuan->id,
                'santri_id' => $santriId,
                'guru_id' => $guru->id,
                'status' => 'hadir',
                'waktu_presensi' => $nowTime,
                'metode_presensi' => 'manual',
                'keterangan' => null,
                'created_at' => $timestamp,
                'updated_at' => $timestamp,
            ])->all();

            if (! empty($rows)) {
                PresensiPertemuan::query()->insert($rows);
            }

            return count($rows);
        });

        ActivityLog::record(
            'presensi_pertemuan.hadir_semua',
            "Menandai {$count} santri hadir pada pertemuan ke-{$pertemuan->pertemuan_ke}.",
            $pertemuan,
        );

        return response()->json([
            'message' => $count > 0
                ? "{$count} santri berhasil ditandai Hadir."
                : 'Seluruh santri sudah memiliki catatan presensi.',
            'data' => $this->buildDetail($pertemuan),
        ]);
    }

    public function tandaiAlfa(Request $request, PertemuanPelajaran $pertemuan): JsonResponse
    {
        $guru = $request->user()->guru;
        if (! $guru || (int) $pertemuan->guru_id !== (int) $guru->id) {
            return response()->json(['message' => 'Anda tidak memiliki akses presensi pada pertemuan ini.'], 403);
        }

        $count = DB::transaction(function () use ($pertemuan, $guru) {
            $santriIds = Santri::query()
                ->where('kelas_id', $pertemuan->kelas_id)
                ->where('status_aktif', true)
                ->pluck('id');

            $existingIds = PresensiPertemuan::query()
                ->where('pertemuan_pelajaran_id', $pertemuan->id)
                ->pluck('santri_id');

            $missingIds = $santriIds->diff($existingIds)->values();
            $timestamp = now();

            $rows = $missingIds->map(fn ($santriId) => [
                'pertemuan_pelajaran_id' => $pertemuan->id,
                'santri_id' => $santriId,
                'guru_id' => $guru->id,
                'status' => 'alfa',
                'waktu_presensi' => null,
                'metode_presensi' => 'manual',
                'keterangan' => 'Tidak hadir pada pertemuan pelajaran',
                'created_at' => $timestamp,
                'updated_at' => $timestamp,
            ])->all();

            if (! empty($rows)) {
                PresensiPertemuan::query()->insert($rows);
            }

            return count($rows);
        });

        ActivityLog::record(
            'presensi_pertemuan.tandai_alfa',
            "Menandai {$count} santri belum dipresensi menjadi Alfa pada pertemuan ke-{$pertemuan->pertemuan_ke}.",
            $pertemuan,
        );

        return response()->json([
            'message' => $count > 0
                ? "{$count} santri ditandai Alfa."
                : 'Tidak ada santri yang belum dipresensi.',
            'data' => $this->buildDetail($pertemuan),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public static function formatDetail(PertemuanPelajaran $pertemuan): array
    {
        PertemuanAttendanceService::syncAutoStatus($pertemuan);

        $pertemuan->load([
            'mataPelajaran:id,kode,nama',
            'kelas:id,kode,nama',
            'guru:id,nip,nama',
            'semester:id,nama',
            'tahunAjaran:id,nama',
            'jadwal:id,hari,jam_mulai,jam_selesai,target_pertemuan',
        ]);

        $santris = Santri::query()
            ->where('kelas_id', $pertemuan->kelas_id)
            ->where('status_aktif', true)
            ->orderBy('nama_lengkap')
            ->get(['id', 'nis', 'nama_lengkap', 'jenis_kelamin']);

        $records = PresensiPertemuan::query()
            ->where('pertemuan_pelajaran_id', $pertemuan->id)
            ->get()
            ->keyBy('santri_id');

        $roster = $santris->map(function (Santri $s) use ($records) {
            $r = $records->get($s->id);

            return [
                'santri_id' => $s->id,
                'nis' => $s->nis,
                'nama_lengkap' => $s->nama_lengkap,
                'jenis_kelamin' => $s->jenis_kelamin,
                'presensi' => $r ? [
                    'id' => $r->id,
                    'status' => $r->status,
                    'waktu_presensi' => $r->waktu_presensi ? substr((string) $r->waktu_presensi, 0, 8) : null,
                    'metode_presensi' => $r->metode_presensi,
                    'keterangan' => $r->keterangan,
                ] : null,
            ];
        })->values();

        $total = $santris->count();
        $hadir = $records->where('status', 'hadir')->count();
        $terlambat = $records->where('status', 'terlambat')->count();
        $sakit = $records->where('status', 'sakit')->count();
        $izin = $records->where('status', 'izin')->count();
        $alfa = $records->where('status', 'alfa')->count();
        $recordedCount = $hadir + $terlambat + $sakit + $izin + $alfa;

        return [
            'id' => $pertemuan->id,
            'jadwal_id' => $pertemuan->jadwal_id,
            'pertemuan_ke' => $pertemuan->pertemuan_ke,
            'target_pertemuan' => (int) ($pertemuan->jadwal?->target_pertemuan ?: 16),
            'tanggal' => $pertemuan->tanggal->toDateString(),
            'hari_label' => IndonesianDay::label(IndonesianDay::fromCarbon($pertemuan->tanggal)),
            'jam_jadwal' => $pertemuan->jadwal
                ? substr((string) $pertemuan->jadwal->jam_mulai, 0, 5).'–'.substr((string) $pertemuan->jadwal->jam_selesai, 0, 5)
                : '-',
            'jam_mulai_aktual' => $pertemuan->jam_mulai_aktual ? substr((string) $pertemuan->jam_mulai_aktual, 0, 5) : null,
            'jam_selesai_aktual' => $pertemuan->jam_selesai_aktual ? substr((string) $pertemuan->jam_selesai_aktual, 0, 5) : null,
            'mata_pelajaran' => $pertemuan->mataPelajaran?->nama ?? '-',
            'kode_mapel' => $pertemuan->mataPelajaran?->kode ?? '-',
            'kelas' => $pertemuan->kelas?->nama ?? '-',
            'guru' => $pertemuan->guru?->nama ?? '-',
            'semester' => $pertemuan->semester?->nama ?? '-',
            'tahun_ajaran' => $pertemuan->tahunAjaran?->nama ?? '-',
            'materi' => $pertemuan->materi,
            'catatan' => $pertemuan->catatan,
            'status' => $pertemuan->status,
            'batas_tepat_waktu_menit' => (int) ($pertemuan->batas_tepat_waktu_menit ?: 2),
            'batas_alfa_menit' => (int) ($pertemuan->batas_alfa_menit ?: 5),
            'started_at' => $pertemuan->created_at?->toIso8601String(),
            'batas_tepat_waktu_at' => $pertemuan->created_at
                ?->copy()
                ->addMinutes((int) ($pertemuan->batas_tepat_waktu_menit ?: 2))
                ->toIso8601String(),
            'batas_alfa_at' => $pertemuan->batas_alfa_at?->toIso8601String(),
            'auto_alfa_applied' => $pertemuan->auto_alfa_applied_at !== null,
            'server_now' => now()->toIso8601String(),
            'stats' => [
                'total_santri' => $total,
                'hadir' => $hadir,
                'terlambat' => $terlambat,
                'sakit' => $sakit,
                'izin' => $izin,
                'alfa' => $alfa,
                'belum' => max(0, $total - $recordedCount),
                'persentase_hadir' => $total > 0 ? round((($hadir + $terlambat) / $total) * 100, 1) : 0.0,
            ],
            'roster' => $roster,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function buildDetail(PertemuanPelajaran $pertemuan): array
    {
        return self::formatDetail($pertemuan);
    }
}
