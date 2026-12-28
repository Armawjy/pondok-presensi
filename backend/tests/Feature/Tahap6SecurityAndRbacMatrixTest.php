<?php

namespace Tests\Feature;

use App\Models\AbsensiGuru;
use App\Models\PengajuanIzin;
use App\Models\PengaturanSistem;
use App\Models\Santri;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class Tahap6SecurityAndRbacMatrixTest extends TestCase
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

    public function test_security_headers_are_present_on_api_responses(): void
    {
        $res = $this->getJson('/api/health')->assertOk();
        $res->assertHeader('X-Content-Type-Options', 'nosniff');
        $res->assertHeader('X-Frame-Options', 'SAMEORIGIN');
        $res->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        $this->assertStringContainsString('camera=(self)', (string) $res->headers->get('Permissions-Policy'));
    }

    public function test_full_cross_role_isolation_matrix(): void
    {
        $kepsek = User::query()->where('email', 'kepsek@pondok.test')->firstOrFail();
        $guru = User::query()->where('email', 'guru@pondok.test')->firstOrFail();
        $santri = User::query()->where('email', 'santri@pondok.test')->firstOrFail();

        // Kepsek cannot mutate attendance or access admin/guru/santri endpoints
        $this->actingAsUser($kepsek);
        $this->getJson('/api/v1/admin/activity-logs')->assertForbidden();
        $this->postJson('/api/v1/guru/absensi/check-in', [])->assertForbidden();
        $this->postJson('/api/v1/guru/santri-absensi/scan', [])->assertForbidden();
        $this->postJson('/api/v1/guru/presensi-ibadah/scan', [])->assertForbidden();
        $this->postJson('/api/v1/guru/santri-absensi/manual', [])->assertForbidden();
        $this->getJson('/api/v1/santri/jadwal')->assertForbidden();

        // Guru cannot access admin, kepsek, reports, or santri self routes
        $this->actingAsUser($guru);
        $this->getJson('/api/v1/admin/activity-logs')->assertForbidden();
        $this->getJson('/api/v1/kepsek/dashboard')->assertForbidden();
        $this->getJson('/api/v1/kepsek/izin-guru')->assertForbidden();
        $this->getJson('/api/v1/reports/absensi-guru')->assertForbidden();
        $this->getJson('/api/v1/santri/qr-card')->assertForbidden();

        // Santri cannot access admin, kepsek, guru, approvals, or reports
        $this->actingAsUser($santri);
        $this->getJson('/api/v1/admin/activity-logs')->assertForbidden();
        $this->getJson('/api/v1/kepsek/dashboard')->assertForbidden();
        $this->getJson('/api/v1/guru/dashboard')->assertForbidden();
        $this->getJson('/api/v1/izin-santri')->assertForbidden();
        $this->getJson('/api/v1/reports/absensi-santri')->assertForbidden();
    }

    public function test_server_ignores_spoofed_status_and_lateness_fields(): void
    {
        Storage::fake('local');
        $santri = User::query()->where('email', 'santri@pondok.test')->firstOrFail();
        $guru = User::query()->where('email', 'guru@pondok.test')->firstOrFail();
        $targetDate = today()->addDays(9)->toDateString();

        // Client tries to spoof status=disetujui on leave request
        $this->actingAsUser($santri);
        $res = $this->postJson('/api/v1/santri/izin', [
            'jenis_izin' => 'sakit',
            'tanggal_mulai' => $targetDate,
            'tanggal_selesai' => $targetDate,
            'alasan' => 'Spoofing test.',
            'status' => 'disetujui',
        ])->assertCreated();

        $izin = PengajuanIzin::query()->findOrFail($res->json('data.id'));
        $this->assertSame('menunggu', $izin->status);

        // Client tries to spoof status=hadir & menit_terlambat=0 on guru check-in
        AbsensiGuru::query()->where('guru_id', $guru->guru->id)->whereDate('tanggal', today())->forceDelete();
        $setting = PengaturanSistem::current();
        $this->actingAsUser($guru);
        $ci = $this->post('/api/v1/guru/absensi/check-in', [
            'latitude' => $setting->latitude,
            'longitude' => $setting->longitude,
            'foto' => UploadedFile::fake()->image('s.jpg', 200, 200),
            'status' => 'dinas_luar',
            'menit_terlambat' => 999,
        ], ['Accept' => 'application/json'])->assertOk();

        $this->assertContains($ci->json('data.status'), ['hadir', 'terlambat']);
        $this->assertNotSame(999, $ci->json('data.menit_terlambat'));
    }

    public function test_malicious_file_uploads_are_rejected(): void
    {
        Storage::fake('local');
        $guru = User::query()->where('email', 'guru@pondok.test')->firstOrFail();
        $admin = User::query()->where('email', 'admin@pondok.test')->firstOrFail();
        $setting = PengaturanSistem::current();

        $this->actingAsUser($guru);
        $this->post('/api/v1/guru/absensi/check-in', [
            'latitude' => $setting->latitude,
            'longitude' => $setting->longitude,
            'foto' => UploadedFile::fake()->create('shell.php', 10, 'application/x-httpd-php'),
        ], ['Accept' => 'application/json'])->assertUnprocessable();

        $this->post('/api/v1/guru/izin', [
            'jenis_izin' => 'sakit',
            'tanggal_mulai' => today()->toDateString(),
            'tanggal_selesai' => today()->toDateString(),
            'alasan' => 'Upload shell test.',
            'lampiran' => UploadedFile::fake()->create('payload.php', 10, 'text/x-php'),
        ], ['Accept' => 'application/json'])->assertUnprocessable();

        $this->actingAsUser($admin);
        $this->post('/api/v1/admin/santris', [
            'nis' => '20269988',
            'nama_lengkap' => 'Test Upload',
            'jenis_kelamin' => 'putra',
            'foto' => UploadedFile::fake()->create('bad.txt', 5, 'text/plain'),
        ], ['Accept' => 'application/json'])->assertUnprocessable();
    }

    public function test_sql_injection_payloads_return_empty_safe_results(): void
    {
        $admin = User::query()->where('email', 'admin@pondok.test')->firstOrFail();
        $this->actingAsUser($admin);
        $payload = urlencode("' OR '1'='1' --");

        $this->getJson("/api/v1/admin/santris?search={$payload}")
            ->assertOk()
            ->assertJsonPath('meta.total', 0);

        $this->getJson("/api/v1/admin/gurus?search={$payload}")
            ->assertOk()
            ->assertJsonPath('meta.total', 0);

        $this->getJson("/api/v1/admin/users?search={$payload}")
            ->assertOk()
            ->assertJsonPath('meta.total', 0);
    }

    public function test_deactivated_user_token_is_immediately_rejected_and_revoked(): void
    {
        $santri = User::query()->where('email', 'santri@pondok.test')->firstOrFail();
        $token = $santri->createToken('active-session')->plainTextToken;

        // Deactivate account mid-session
        $santri->update(['is_active' => false]);

        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/v1/auth/me')
            ->assertForbidden();

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_santri_photo_privacy_and_admin_activity_logs(): void
    {
        Storage::fake('local');
        $admin = User::query()->where('email', 'admin@pondok.test')->firstOrFail();
        $kepsek = User::query()->where('email', 'kepsek@pondok.test')->firstOrFail();
        $santriUser = User::query()->where('email', 'santri@pondok.test')->firstOrFail();
        $otherSantriUser = User::query()->where('email', 'santri2@pondok.test')->firstOrFail();

        $santri = $santriUser->santri;
        $path = UploadedFile::fake()->image('avatar.jpg', 200, 200)->store('photos/santris', 'local');
        $santri->update(['foto' => $path]);

        $this->actingAsUser($santriUser);
        $this->get("/api/v1/media/santris/{$santri->id}/photo")->assertOk();

        $this->actingAsUser($admin);
        $this->get("/api/v1/media/santris/{$santri->id}/photo")->assertOk();
        $this->getJson('/api/v1/admin/activity-logs')->assertOk()->assertJsonStructure(['data', 'meta']);

        $this->actingAsUser($kepsek);
        $this->get("/api/v1/media/santris/{$santri->id}/photo")->assertOk();

        $this->actingAsUser($otherSantriUser);
        $this->get("/api/v1/media/santris/{$santri->id}/photo")->assertForbidden();
    }
}
