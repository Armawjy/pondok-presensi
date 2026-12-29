<?php

namespace Tests\Feature;

use App\Models\Guru;
use App\Models\Jadwal;
use App\Models\Kelas;
use App\Models\MataPelajaran;
use App\Models\PengajuanIzin;
use App\Models\PertemuanPelajaran;
use App\Models\PresensiPertemuan;
use App\Models\QrToken;
use App\Models\Santri;
use App\Models\Semester;
use App\Models\TahunAjaran;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PertemuanPelajaranTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    private function actingAsUser(User $user): void
    {
        $token = $user->createToken('test')->plainTextToken;
        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer '.$token);
    }

    public function test_guru_pertemuan_lifecycle_qr_manual_bulk_and_authorization(): void
    {
        $guruUser = User::query()->where('email', 'guru@pondok.test')->firstOrFail();
        $guru = $guruUser->guru;
        $santriUser = User::query()->where('email', 'santri@pondok.test')->firstOrFail();
        $kepsekUser = User::query()->where('email', 'kepsek@pondok.test')->firstOrFail();

        $jadwal = Jadwal::query()->where('guru_id', $guru->id)->where('is_active', true)->firstOrFail();

        // Non-guru roles cannot create or manage pertemuan
        $this->actingAsUser($santriUser);
        $this->postJson('/api/v1/guru/pertemuan', [
            'jadwal_id' => $jadwal->id,
            'materi' => 'Percobaan ilegal',
        ])->assertForbidden();

        $this->actingAsUser($kepsekUser);
        $this->postJson('/api/v1/guru/pertemuan', [
            'jadwal_id' => $jadwal->id,
            'materi' => 'Kepsek hanya baca',
        ])->assertForbidden();

        // Create another guru's jadwal to verify cross-teacher authorization
        $otherGuru = Guru::query()->create([
            'nip' => '999888777666',
            'nama' => 'Ustadz Lain',
            'jenis_kelamin' => 'putra',
            'status_kepegawaian' => 'tetap',
            'is_active' => true,
        ]);
        $otherJadwal = Jadwal::query()->create([
            'mata_pelajaran_id' => MataPelajaran::query()->firstOrFail()->id,
            'guru_id' => $otherGuru->id,
            'kelas_id' => $jadwal->kelas_id,
            'tahun_ajaran_id' => TahunAjaran::query()->firstOrFail()->id,
            'semester_id' => Semester::query()->firstOrFail()->id,
            'hari' => 'selasa',
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '09:30:00',
            'is_active' => true,
        ]);

        // Guru cannot start pertemuan on another teacher's jadwal
        $this->actingAsUser($guruUser);
        $this->postJson('/api/v1/guru/pertemuan', [
            'jadwal_id' => $otherJadwal->id,
            'materi' => 'Bukan jadwal saya',
        ])->assertForbidden();

        // Start pertemuan 1 for today
        $today = today()->toDateString();
        $res1 = $this->postJson('/api/v1/guru/pertemuan', [
            'jadwal_id' => $jadwal->id,
            'tanggal' => $today,
            'materi' => 'Bab 1 Pendahuluan',
            'catatan' => 'Latihan di kelas',
        ])->assertCreated();

        $p1Id = (int) $res1->json('data.id');
        $this->assertSame(1, $res1->json('data.pertemuan_ke'));
        $this->assertSame('berlangsung', $res1->json('data.status'));

        // Duplicate jadwal + tanggal rejected
        $this->postJson('/api/v1/guru/pertemuan', [
            'jadwal_id' => $jadwal->id,
            'tanggal' => $today,
            'materi' => 'Duplikat',
        ])->assertStatus(422);

        // Start pertemuan 2 for yesterday -> auto increments pertemuan_ke to 2
        $yesterday = today()->subDay()->toDateString();
        $res2 = $this->postJson('/api/v1/guru/pertemuan', [
            'jadwal_id' => $jadwal->id,
            'tanggal' => $yesterday,
            'materi' => 'Bab 0 Pengantar',
        ])->assertCreated();
        $this->assertSame(2, $res2->json('data.pertemuan_ke'));

        // QR scan inside class works, duplicate rejected, wrong class rejected
        $classSantri = Santri::query()->where('kelas_id', $jadwal->kelas_id)->where('status_aktif', true)->firstOrFail();
        $qrToken = $classSantri->activeQrToken ?? QrToken::query()->create([
            'santri_id' => $classSantri->id,
            'token' => QrToken::generateSecureToken(),
            'is_active' => true,
            'generated_at' => now(),
        ]);

        $this->postJson("/api/v1/guru/pertemuan/{$p1Id}/scan", [
            'token' => $qrToken->token,
        ])->assertOk();

        $this->postJson("/api/v1/guru/pertemuan/{$p1Id}/scan", [
            'token' => $qrToken->token,
        ])->assertStatus(422);

        // Wrong class santri rejected
        $otherKelas = Kelas::query()->where('id', '!=', $jadwal->kelas_id)->first();
        if ($otherKelas) {
            $outsideSantri = Santri::query()->create([
                'kelas_id' => $otherKelas->id,
                'nis' => 'OUT-999001',
                'nama_lengkap' => 'Santri Kelas Lain',
                'jenis_kelamin' => $otherKelas->kelompok_gender,
                'status_aktif' => true,
            ]);
            $outsideToken = QrToken::query()->create([
                'santri_id' => $outsideSantri->id,
                'token' => QrToken::generateSecureToken(),
                'is_active' => true,
                'generated_at' => now(),
            ]);

            $this->postJson("/api/v1/guru/pertemuan/{$p1Id}/scan", [
                'token' => $outsideToken->token,
            ])->assertForbidden();
        }

        // Manual input, hadir-semua, tandai-alfa, finish pertemuan
        $this->postJson("/api/v1/guru/pertemuan/{$p1Id}/manual", [
            'santri_id' => $classSantri->id,
            'status' => 'izin',
            'keterangan' => 'Izin keluarga',
        ])->assertOk();

        $this->postJson("/api/v1/guru/pertemuan/{$p1Id}/hadir-semua")->assertOk();
        $this->postJson("/api/v1/guru/pertemuan/{$p1Id}/tandai-alfa")->assertOk();

        $finish = $this->putJson("/api/v1/guru/pertemuan/{$p1Id}", [
            'materi' => 'Bab 1 Pendahuluan (Revisi)',
            'status' => 'selesai',
        ])->assertOk();
        $this->assertSame('selesai', $finish->json('data.status'));
        $this->assertNotNull($finish->json('data.jam_selesai_aktual'));

        // Santri portal can view pertemuan recap
        $this->actingAsUser($santriUser);
        $this->getJson('/api/v1/santri/pertemuan')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'semesters',
                    'selected_semester_id',
                    'rekap_mapel',
                    'riwayat',
                ],
            ]);
    }

    public function test_admin_kepsek_monitoring_reports_and_admin_actions(): void
    {
        $adminUser = User::query()->where('email', 'admin@pondok.test')->firstOrFail();
        $kepsekUser = User::query()->where('email', 'kepsek@pondok.test')->firstOrFail();
        $guruUser = User::query()->where('email', 'guru@pondok.test')->firstOrFail();
        $jadwal = Jadwal::query()->where('guru_id', $guruUser->guru->id)->where('is_active', true)->firstOrFail();

        $this->actingAsUser($guruUser);
        $created = $this->postJson('/api/v1/guru/pertemuan', [
            'jadwal_id' => $jadwal->id,
            'tanggal' => today()->toDateString(),
            'materi' => 'Uji Monitoring',
        ])->assertCreated();
        $pertemuanId = (int) $created->json('data.id');
        $this->postJson("/api/v1/guru/pertemuan/{$pertemuanId}/hadir-semua")->assertOk();

        // Kepsek can read monitoring, detail, and report exports
        $this->actingAsUser($kepsekUser);
        $this->getJson('/api/v1/pertemuan-monitoring')
            ->assertOk()
            ->assertJsonPath('data.summary.total_pertemuan', 1);

        $this->getJson("/api/v1/pertemuan-monitoring/{$pertemuanId}")
            ->assertOk()
            ->assertJsonPath('data.materi', 'Uji Monitoring');

        $this->getJson('/api/v1/reports/pertemuan-kelas')
            ->assertOk()
            ->assertJsonPath('data.type', 'pertemuan-kelas');

        $this->get('/api/v1/reports/pertemuan-kelas/export/excel')->assertOk();
        $this->get('/api/v1/reports/pertemuan-kelas/export/pdf')->assertOk();

        // Kepsek CANNOT update target or delete pertemuan
        $this->patchJson("/api/v1/admin/pertemuan/jadwal/{$jadwal->id}/target", [
            'target_pertemuan' => 20,
        ])->assertForbidden();
        $this->deleteJson("/api/v1/admin/pertemuan/{$pertemuanId}")->assertForbidden();

        // Admin CAN update target and delete pertemuan
        $this->actingAsUser($adminUser);
        $this->patchJson("/api/v1/admin/pertemuan/jadwal/{$jadwal->id}/target", [
            'target_pertemuan' => 24,
        ])
            ->assertOk()
            ->assertJsonPath('data.target_pertemuan', 24);

        $this->assertDatabaseHas('jadwals', [
            'id' => $jadwal->id,
            'target_pertemuan' => 24,
        ]);

        $this->deleteJson("/api/v1/admin/pertemuan/{$pertemuanId}")->assertOk();
        $this->assertSame(0, PertemuanPelajaran::query()->count());
    }

    public function test_auto_alfa_5_minutes_late_detection_and_auto_izin_sync(): void
    {
        $guruUser = User::query()->where('email', 'guru@pondok.test')->firstOrFail();
        $guru = $guruUser->guru;
        $jadwal = Jadwal::query()->where('guru_id', $guru->id)->where('is_active', true)->firstOrFail();

        // Ensure 3 distinct active santris in this class
        $santris = Santri::query()->where('kelas_id', $jadwal->kelas_id)->where('status_aktif', true)->get();
        while ($santris->count() < 3) {
            $idx = $santris->count() + 1;
            $s = Santri::query()->create([
                'kelas_id' => $jadwal->kelas_id,
                'nis' => "AUTO-TEST-00{$idx}",
                'nama_lengkap' => "Santri Uji {$idx}",
                'jenis_kelamin' => 'putra',
                'status_aktif' => true,
            ]);
            $santris->push($s);
        }

        $onTimeSantri = $santris[0];
        $lateSantri = $santris[1];
        $izinSantri = $santris[2];

        foreach ([$onTimeSantri, $lateSantri] as $st) {
            if (! $st->activeQrToken) {
                QrToken::query()->create([
                    'santri_id' => $st->id,
                    'token' => QrToken::generateSecureToken(),
                    'is_active' => true,
                    'generated_at' => now(),
                ]);
            }
        }
        $onTimeToken = $onTimeSantri->fresh()->activeQrToken->token;
        $lateToken = $lateSantri->fresh()->activeQrToken->token;

        $today = today()->toDateString();

        // Create approved izin for $izinSantri today
        PengajuanIzin::query()->create([
            'pemohon_type' => 'santri',
            'santri_id' => $izinSantri->id,
            'jenis_izin' => 'izin_pulang',
            'tanggal_mulai' => $today,
            'tanggal_selesai' => $today,
            'alasan' => 'Acara keluarga',
            'status' => 'disetujui',
        ]);

        // Freeze time and start pertemuan with 2 min on-time, 5 min auto-alfa
        $startTime = now()->startOfMinute();
        $this->travelTo($startTime);

        $this->actingAsUser($guruUser);
        $created = $this->postJson('/api/v1/guru/pertemuan', [
            'jadwal_id' => $jadwal->id,
            'tanggal' => $today,
            'materi' => 'Uji Auto-Alfa 5 Menit',
            'batas_tepat_waktu_menit' => 2,
            'batas_alfa_menit' => 5,
        ])->assertCreated();

        $pertemuanId = (int) $created->json('data.id');

        // Approved leave must be auto-synced immediately as izin
        $this->assertDatabaseHas('presensi_pertemuans', [
            'pertemuan_pelajaran_id' => $pertemuanId,
            'santri_id' => $izinSantri->id,
            'status' => 'izin',
        ]);

        // Scan within 2 minutes -> hadir
        $this->travelTo($startTime->copy()->addSeconds(60));
        $this->postJson("/api/v1/guru/pertemuan/{$pertemuanId}/scan", [
            'token' => $onTimeToken,
        ])
            ->assertOk()
            ->assertJsonPath('data.status', 'hadir');

        // Scan at 3m 15s (between 2 and 5 minutes) -> terlambat with duration & scan time
        $this->travelTo($startTime->copy()->addSeconds(195));
        $lateRes = $this->postJson("/api/v1/guru/pertemuan/{$pertemuanId}/scan", [
            'token' => $lateToken,
        ])
            ->assertOk()
            ->assertJsonPath('data.status', 'terlambat');
        $this->assertStringContainsString('Terlambat 1 menit 15 detik', (string) $lateRes->json('data.keterangan'));

        // Travel past 5 minutes -> remaining santri auto-marked alfa, scan rejected 422
        $this->travelTo($startTime->copy()->addMinutes(6));

        $lateSantri->fresh();
        $after = $this->getJson("/api/v1/guru/pertemuan/{$pertemuanId}")->assertOk();
        $this->assertTrue((bool) $after->json('data.auto_alfa_applied'));

        // Confirm on-time, late, and izin santris were NOT overwritten to alfa
        $this->assertDatabaseHas('presensi_pertemuans', [
            'pertemuan_pelajaran_id' => $pertemuanId,
            'santri_id' => $onTimeSantri->id,
            'status' => 'hadir',
        ]);
        $this->assertDatabaseHas('presensi_pertemuans', [
            'pertemuan_pelajaran_id' => $pertemuanId,
            'santri_id' => $lateSantri->id,
            'status' => 'terlambat',
        ]);
        $this->assertDatabaseHas('presensi_pertemuans', [
            'pertemuan_pelajaran_id' => $pertemuanId,
            'santri_id' => $izinSantri->id,
            'status' => 'izin',
        ]);

        // If there were any other un-scanned santri in class, they are now alfa
        $autoAlfaRecords = PresensiPertemuan::query()
            ->where('pertemuan_pelajaran_id', $pertemuanId)
            ->where('status', 'alfa')
            ->get();
        foreach ($autoAlfaRecords as $rec) {
            $this->assertStringContainsString('Otomatis Alfa', (string) $rec->keterangan);
        }

        // Scanning after 5-minute window returns 422
        $extraSantri = Santri::query()->create([
            'kelas_id' => $jadwal->kelas_id,
            'nis' => 'LATE-CLOSED-001',
            'nama_lengkap' => 'Santri Telat Tutup',
            'jenis_kelamin' => 'putra',
            'status_aktif' => true,
        ]);
        $extraToken = QrToken::query()->create([
            'santri_id' => $extraSantri->id,
            'token' => QrToken::generateSecureToken(),
            'is_active' => true,
            'generated_at' => now(),
        ])->token;

        $this->postJson("/api/v1/guru/pertemuan/{$pertemuanId}/scan", [
            'token' => $extraToken,
        ])->assertStatus(422);

        $this->travelBack();
    }

    public function test_santri_riwayat_semester_summary_and_pdf_export(): void
    {
        $santriUser = User::query()->where('email', 'santri@pondok.test')->firstOrFail();
        $guruUser = User::query()->where('email', 'guru@pondok.test')->firstOrFail();

        $this->actingAsUser($santriUser);
        $this->getJson('/api/v1/santri/riwayat-kehadiran')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'bulan',
                    'santri' => ['nis', 'nama_lengkap', 'kelas', 'status_aktif'],
                    'semester_summary' => [
                        '*' => [
                            'semester_id',
                            'semester_label',
                            'is_active',
                            'status_santri',
                            'kelas' => ['total_pertemuan', 'hadir', 'terlambat', 'sakit', 'izin', 'alfa', 'persentase'],
                            'ibadah' => ['dhuha_hadir', 'dhuha_total', 'dzuhur_hadir', 'dzuhur_total', 'persentase'],
                        ],
                    ],
                ],
            ]);

        $pdfRes = $this->get('/api/v1/santri/riwayat-kehadiran/pdf')->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $pdfRes->headers->get('Content-Type'));

        // Non-santri role is forbidden
        $this->actingAsUser($guruUser);
        $this->get('/api/v1/santri/riwayat-kehadiran/pdf')->assertForbidden();
    }
}
