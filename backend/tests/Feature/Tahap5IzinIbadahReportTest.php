<?php

namespace Tests\Feature;

use App\Models\AbsensiGuru;
use App\Models\AbsensiSantri;
use App\Models\JadwalIbadah;
use App\Models\PengajuanIzin;
use App\Models\PresensiIbadah;
use App\Models\QrToken;
use App\Models\Santri;
use App\Models\User;
use Carbon\Carbon;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class Tahap5IzinIbadahReportTest extends TestCase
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

    public function test_guru_izin_submission_and_kepsek_approval_workflow(): void
    {
        Storage::fake('local');
        $guruUser = User::query()->where('email', 'guru@pondok.test')->firstOrFail();
        $kepsekUser = User::query()->where('email', 'kepsek@pondok.test')->firstOrFail();
        $santriUser = User::query()->where('email', 'santri@pondok.test')->firstOrFail();
        $targetDate = today()->addDays(5)->toDateString();

        // Guru submits leave request with attachment
        $this->actingAsUser($guruUser);
        $submit = $this->post('/api/v1/guru/izin', [
            'jenis_izin' => 'dinas_luar',
            'tanggal_mulai' => $targetDate,
            'tanggal_selesai' => $targetDate,
            'alasan' => 'Pelatihan kurikulum pesantren.',
            'lampiran' => UploadedFile::fake()->create('surat.pdf', 120, 'application/pdf'),
        ], ['Accept' => 'application/json'])->assertCreated();

        $izinId = $submit->json('data.id');

        // Rule 8: attendance must NOT change before approval
        $this->assertDatabaseMissing('absensi_gurus', [
            'guru_id' => $guruUser->guru->id,
            'tanggal' => $targetDate,
        ]);

        // Attachment access control
        $this->actingAsUser($guruUser);
        $this->get("/api/v1/media/pengajuan-izin/{$izinId}/lampiran")->assertOk();
        $this->actingAsUser($kepsekUser);
        $this->get("/api/v1/media/pengajuan-izin/{$izinId}/lampiran")->assertOk();
        $this->actingAsUser($santriUser);
        $this->get("/api/v1/media/pengajuan-izin/{$izinId}/lampiran")->assertForbidden();

        // Kepsek approves -> syncs absensi_gurus
        $this->actingAsUser($kepsekUser);
        $this->postJson("/api/v1/kepsek/izin-guru/{$izinId}/approve", [
            'catatan_keputusan' => 'Disetujui untuk tugas resmi.',
        ])->assertOk();

        $this->assertDatabaseHas('absensi_gurus', [
            'guru_id' => $guruUser->guru->id,
            'tanggal' => $targetDate,
            'status' => 'dinas_luar',
        ]);

        // Reject requires note & doesn't change attendance
        $targetDate2 = today()->addDays(6)->toDateString();
        $this->actingAsUser($guruUser);
        $res2 = $this->postJson('/api/v1/guru/izin', [
            'jenis_izin' => 'cuti',
            'tanggal_mulai' => $targetDate2,
            'tanggal_selesai' => $targetDate2,
            'alasan' => 'Cuti uji.',
        ])->assertCreated();
        $izin2Id = $res2->json('data.id');

        $this->actingAsUser($kepsekUser);
        $this->postJson("/api/v1/kepsek/izin-guru/{$izin2Id}/reject", [])->assertUnprocessable();
        $this->postJson("/api/v1/kepsek/izin-guru/{$izin2Id}/reject", [
            'catatan_keputusan' => 'Jadwal mengajar padat.',
        ])->assertOk();
        $this->assertDatabaseMissing('absensi_gurus', [
            'guru_id' => $guruUser->guru->id,
            'tanggal' => $targetDate2,
        ]);
    }

    public function test_santri_izin_and_guru_class_scoped_approval(): void
    {
        $santriUser = User::query()->where('email', 'santri@pondok.test')->firstOrFail();
        $guruUser = User::query()->where('email', 'guru@pondok.test')->firstOrFail();
        $targetDate = today()->addDays(4)->toDateString();

        $this->actingAsUser($santriUser);
        $create = $this->postJson('/api/v1/santri/izin', [
            'jenis_izin' => 'sakit',
            'tanggal_mulai' => $targetDate,
            'tanggal_selesai' => $targetDate,
            'alasan' => 'Demam tinggi.',
        ])->assertCreated();
        $izinId = $create->json('data.id');

        // Not synced before approval
        $this->assertDatabaseMissing('absensi_santris', [
            'santri_id' => $santriUser->santri->id,
            'tanggal' => $targetDate,
        ]);

        // Unassigned guru rejected (guru6 only handles putri)
        $otherGuruUser = User::query()->where('email', 'guru6@pondok.test')->firstOrFail();
        $this->actingAsUser($otherGuruUser);
        $this->postJson("/api/v1/izin-santri/{$izinId}/approve")->assertForbidden();

        // Assigned guru approves -> synced to absensi_santris
        $this->actingAsUser($guruUser);
        $this->postJson("/api/v1/izin-santri/{$izinId}/approve", ['catatan_keputusan' => 'Lekas sembuh.'])
            ->assertOk();

        $this->assertDatabaseHas('absensi_santris', [
            'santri_id' => $santriUser->santri->id,
            'tanggal' => $targetDate,
            'status' => 'sakit',
        ]);
    }

    public function test_presensi_ibadah_rules_separate_from_school_attendance(): void
    {
        $guruUser = User::query()->where('email', 'guru@pondok.test')->firstOrFail();
        $guru = $guruUser->guru;
        $assignedIds = $guru->assignedKelasIds();
        $santri = Santri::query()->whereIn('kelas_id', $assignedIds)->firstOrFail();
        $otherSantri = Santri::query()->whereNotIn('kelas_id', $assignedIds)->firstOrFail();

        $dhuha = JadwalIbadah::query()->where('nama_kegiatan', 'Sholat Dhuha')->firstOrFail();
        $dzuhur = JadwalIbadah::query()->where('nama_kegiatan', 'Sholat Dzuhur')->firstOrFail();
        $todayStr = today()->toDateString();

        PresensiIbadah::query()->where('santri_id', $santri->id)->whereDate('tanggal', $todayStr)->forceDelete();
        AbsensiSantri::query()->where('santri_id', $santri->id)->whereDate('tanggal', $todayStr)->forceDelete();

        $this->actingAsUser($guruUser);
        $token = QrToken::query()->where('santri_id', $santri->id)->where('is_active', true)->firstOrFail();
        $otherToken = QrToken::query()->where('santri_id', $otherSantri->id)->where('is_active', true)->firstOrFail();

        // Unassigned class rejected
        $this->postJson('/api/v1/guru/presensi-ibadah/scan', [
            'token' => $otherToken->token,
            'jadwal_ibadah_id' => $dhuha->id,
        ])->assertForbidden();

        // Dhuha scan succeeds
        $this->postJson('/api/v1/guru/presensi-ibadah/scan', [
            'token' => $token->token,
            'jadwal_ibadah_id' => $dhuha->id,
        ])->assertOk();

        // Duplicate Dhuha same day rejected
        $this->postJson('/api/v1/guru/presensi-ibadah/scan', [
            'token' => $token->token,
            'jadwal_ibadah_id' => $dhuha->id,
        ])->assertStatus(422);

        // Dzuhur same day succeeds independently
        $this->postJson('/api/v1/guru/presensi-ibadah/scan', [
            'token' => $token->token,
            'jadwal_ibadah_id' => $dzuhur->id,
        ])->assertOk();

        // Override tidak_hadir -> hadir via QR scan on a separate date
        $yesterdayStr = today()->subDay()->toDateString();
        $this->postJson('/api/v1/guru/presensi-ibadah/manual', [
            'santri_id' => $santri->id,
            'jadwal_ibadah_id' => $dzuhur->id,
            'tanggal' => $yesterdayStr,
            'status' => 'tidak_hadir',
        ])->assertOk();

        $this->postJson('/api/v1/guru/presensi-ibadah/scan', [
            'token' => $token->token,
            'jadwal_ibadah_id' => $dzuhur->id,
            'tanggal' => $yesterdayStr,
        ])
            ->assertOk()
            ->assertJsonPath('data.status', 'hadir');

        $this->assertDatabaseHas('presensi_ibadah', [
            'santri_id' => $santri->id,
            'jadwal_ibadah_id' => $dzuhur->id,
            'tanggal' => $yesterdayStr,
            'status' => 'hadir',
            'metode_presensi' => 'qr',
        ]);

        // Duplicate scan after already hadir is still rejected
        $this->postJson('/api/v1/guru/presensi-ibadah/scan', [
            'token' => $token->token,
            'jadwal_ibadah_id' => $dzuhur->id,
            'tanggal' => $yesterdayStr,
        ])->assertStatus(422);

        // School attendance table stays untouched
        $this->assertDatabaseMissing('absensi_santris', [
            'santri_id' => $santri->id,
            'tanggal' => $todayStr,
        ]);

        // Inactive schedule rejected
        $dhuha->update(['status_aktif' => false]);
        $this->postJson('/api/v1/guru/presensi-ibadah/manual', [
            'santri_id' => $santri->id,
            'jadwal_ibadah_id' => $dhuha->id,
            'status' => 'hadir',
        ])->assertStatus(422);
    }

    public function test_reports_and_excel_pdf_exports_enforce_rbac(): void
    {
        $admin = User::query()->where('email', 'admin@pondok.test')->firstOrFail();
        $kepsek = User::query()->where('email', 'kepsek@pondok.test')->firstOrFail();
        $guru = User::query()->where('email', 'guru@pondok.test')->firstOrFail();
        $santri = User::query()->where('email', 'santri@pondok.test')->firstOrFail();

        // Guru & Santri forbidden
        $this->actingAsUser($guru);
        $this->getJson('/api/v1/reports/absensi-santri')->assertForbidden();
        $this->actingAsUser($santri);
        $this->getJson('/api/v1/reports/ibadah-dhuha')->assertForbidden();

        // Admin & Kepsek allowed on all 4 types
        foreach ([$admin, $kepsek] as $user) {
            $this->actingAsUser($user);
            foreach (['absensi-guru', 'absensi-santri', 'ibadah-dhuha', 'ibadah-dzuhur'] as $type) {
                $this->getJson("/api/v1/reports/{$type}")
                    ->assertOk()
                    ->assertJsonStructure(['data' => ['type', 'title', 'columns', 'rows', 'summary']]);
            }
        }

        // Excel export returns valid xlsx binary (PK header)
        $this->actingAsUser($kepsek);
        $xlsx = $this->get('/api/v1/reports/ibadah-dhuha/export/excel');
        $xlsx->assertOk();
        $this->assertStringContainsString('spreadsheetml', (string) $xlsx->headers->get('content-type'));

        // PDF export returns valid PDF binary (%PDF-)
        $pdf = $this->get('/api/v1/reports/absensi-santri/export/pdf');
        $pdf->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $pdf->headers->get('content-type'));
        $this->assertStringStartsWith('%PDF-', $pdf->getContent());

        // Keterlambatan column uses readable text instead of raw minute integer
        $santriReport = $this->getJson('/api/v1/reports/absensi-santri')->assertOk();
        $columns = $santriReport->json('data.columns');
        $this->assertContains('Keterlambatan', $columns);
        $this->assertNotContains('Terlambat (mnt)', $columns);

        $keterlambatanIdx = array_search('Keterlambatan', $columns, true);
        $rows = $santriReport->json('data.rows');
        $this->assertNotEmpty($rows);
        foreach ($rows as $row) {
            $val = (string) $row[$keterlambatanIdx];
            $this->assertTrue(
                $val === '-' || $val === 'Tepat Waktu' || str_contains($val, 'menit') || str_contains($val, 'jam'),
                "Unexpected keterlambatan format: {$val}",
            );
        }
    }

    public function test_ibadah_late_scan_note_and_bulk_remaining_mark_endpoints(): void
    {
        $guruUser = User::query()->where('email', 'guru@pondok.test')->firstOrFail();
        $guru = $guruUser->guru;
        $assignedIds = $guru->assignedKelasIds();
        $dhuha = JadwalIbadah::query()->where('nama_kegiatan', 'Sholat Dhuha')->firstOrFail();
        $mandatoryKelasId = $dhuha->kelas()->whereIn('kelas.id', $assignedIds)->value('kelas.id');
        $santris = Santri::query()->where('kelas_id', $mandatoryKelasId)->where('status_aktif', true)->get();
        $this->assertGreaterThanOrEqual(2, $santris->count());

        $otherKelasSantri = Santri::query()->whereNotIn('kelas_id', $assignedIds)->firstOrFail();
        $todayStr = today()->toDateString();

        PresensiIbadah::query()->where('kelas_id', $mandatoryKelasId)->whereDate('tanggal', $todayStr)->forceDelete();
        AbsensiSantri::query()->where('kelas_id', $mandatoryKelasId)->whereDate('tanggal', $todayStr)->forceDelete();

        $this->actingAsUser($guruUser);
        $firstSantri = $santris->first();
        $firstToken = QrToken::query()->where('santri_id', $firstSantri->id)->where('is_active', true)->firstOrFail();

        // Late prayer scan (20 minutes after jam_mulai, past 15-min default tolerance)
        $jamMulai = strlen((string) $dhuha->jam_mulai) === 5 ? $dhuha->jam_mulai.':00' : (string) $dhuha->jam_mulai;
        $lateTime = Carbon::createFromFormat('Y-m-d H:i:s', "{$todayStr} {$jamMulai}")->addMinutes(20);
        try {
            Carbon::setTestNow($lateTime);
            $lateRes = $this->postJson('/api/v1/guru/presensi-ibadah/scan', [
                'token' => $firstToken->token,
                'jadwal_ibadah_id' => $dhuha->id,
                'tanggal' => $todayStr,
            ])->assertOk()
                ->assertJsonPath('data.status', 'hadir')
                ->assertJsonPath('data.is_terlambat', true);

            $this->assertStringContainsString('Terlambat', (string) $lateRes->json('data.keterangan'));
        } finally {
            Carbon::setTestNow();
        }

        // Bulk mark remaining prayer absents
        $expectedRemaining = $santris->count() - 1;
        $this->postJson('/api/v1/guru/presensi-ibadah/mark-remaining-absent', [
            'jadwal_ibadah_id' => $dhuha->id,
            'kelas_id' => $mandatoryKelasId,
            'tanggal' => $todayStr,
        ])->assertOk()
            ->assertJsonPath('data.marked_count', $expectedRemaining);

        $this->assertDatabaseHas('presensi_ibadah', [
            'santri_id' => $firstSantri->id,
            'jenis_kegiatan' => 'Sholat Dhuha',
            'status' => 'hadir',
        ]);
        $this->assertSame(
            $expectedRemaining,
            PresensiIbadah::query()
                ->where('kelas_id', $mandatoryKelasId)
                ->where('jenis_kegiatan', 'Sholat Dhuha')
                ->whereDate('tanggal', $todayStr)
                ->where('status', 'tidak_hadir')
                ->count(),
        );

        // Bulk mark remaining school alfa rejects unassigned class
        $this->postJson('/api/v1/guru/santri-absensi/mark-remaining-alfa', [
            'kelas_id' => $otherKelasSantri->kelas_id,
            'tanggal' => $todayStr,
        ])->assertForbidden();

        // Bulk mark remaining school alfa marks all unrecorded in assigned class
        $this->postJson('/api/v1/guru/santri-absensi/mark-remaining-alfa', [
            'kelas_id' => $mandatoryKelasId,
            'tanggal' => $todayStr,
        ])->assertOk()
            ->assertJsonPath('data.marked_count', $santris->count());

        $this->assertSame(
            $santris->count(),
            AbsensiSantri::query()
                ->where('kelas_id', $mandatoryKelasId)
                ->whereDate('tanggal', $todayStr)
                ->where('status', 'alfa')
                ->count(),
        );
    }
}
