<?php

namespace Tests\Feature;

use App\Models\AbsensiGuru;
use App\Models\Guru;
use App\Models\Kelas;
use App\Models\PengaturanSistem;
use App\Models\QrToken;
use App\Models\Santri;
use App\Models\User;
use App\Services\GeoDistanceService;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class Tahap4QrGpsSelfieTest extends TestCase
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

    public function test_geo_distance_service_is_accurate(): void
    {
        $geo = new GeoDistanceService;
        $same = $geo->distanceInMeters(-5.147665, 119.432732, -5.147665, 119.432732);
        $this->assertSame(0, $same);

        // ~111m per 0.001 degree latitude
        $near = $geo->distanceInMeters(-5.147665, 119.432732, -5.146665, 119.432732);
        $this->assertGreaterThan(100, $near);
        $this->assertLessThan(125, $near);
    }

    public function test_admin_qr_cards_list_and_pdf_generation(): void
    {
        $admin = User::query()->role('admin')->firstOrFail();
        $this->actingAsUser($admin);

        $this->getJson('/api/v1/admin/qr-cards')
            ->assertOk()
            ->assertJsonCount(20, 'data.cards');

        $santri = Santri::query()->firstOrFail();
        $single = $this->get("/api/v1/admin/qr-cards/{$santri->id}/pdf");
        $single->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $single->headers->get('content-type'));
        $this->assertStringStartsWith('%PDF-', $single->getContent());

        $kelas = Kelas::query()->firstOrFail();
        $bulk = $this->get("/api/v1/admin/qr-cards/bulk/pdf?kelas_id={$kelas->id}");
        $bulk->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $bulk->headers->get('content-type'));
        $this->assertStringStartsWith('%PDF-', $bulk->getContent());

        // Non-admin rejected
        $santriUser = User::query()->role('santri')->firstOrFail();
        $this->actingAsUser($santriUser);
        $this->getJson('/api/v1/admin/qr-cards')->assertForbidden();
    }

    public function test_santri_digital_qr_card_endpoint(): void
    {
        $santriUser = User::query()->where('email', 'santri@pondok.test')->firstOrFail();
        $this->actingAsUser($santriUser);

        $this->getJson('/api/v1/santri/qr-card')
            ->assertOk()
            ->assertJsonStructure(['data' => ['nama_pondok', 'nis', 'nama_lengkap', 'kelas', 'token']]);
    }

    public function test_guru_gps_selfie_check_in_check_out_and_protected_media(): void
    {
        Storage::fake('local');
        $setting = PengaturanSistem::current();
        $guruUser = User::query()->where('email', 'guru@pondok.test')->firstOrFail();
        $guru = $guruUser->guru;
        $otherGuruUser = User::query()->where('email', 'guru2@pondok.test')->firstOrFail();
        $adminUser = User::query()->where('email', 'admin@pondok.test')->firstOrFail();
        $kepsekUser = User::query()->where('email', 'kepsek@pondok.test')->firstOrFail();
        $santriUser = User::query()->where('email', 'santri@pondok.test')->firstOrFail();

        // Remove today's seeded record so we can test fresh check-in/out
        AbsensiGuru::query()->where('guru_id', $guru->id)->whereDate('tanggal', today())->forceDelete();

        $this->actingAsUser($guruUser);

        // Out of radius -> 422
        $this->post('/api/v1/guru/absensi/check-in', [
            'latitude' => $setting->latitude + 0.05,
            'longitude' => $setting->longitude + 0.05,
            'foto' => UploadedFile::fake()->image('selfie.jpg', 300, 300),
        ], ['Accept' => 'application/json'])->assertStatus(422);

        // Inside radius -> 200
        $checkIn = $this->post('/api/v1/guru/absensi/check-in', [
            'latitude' => $setting->latitude,
            'longitude' => $setting->longitude,
            'foto' => UploadedFile::fake()->image('selfie-in.jpg', 300, 300),
        ], ['Accept' => 'application/json'])->assertOk();

        $absensiId = $checkIn->json('data.id');
        $record = AbsensiGuru::query()->findOrFail($absensiId);
        Storage::disk('local')->assertExists($record->foto_masuk);

        // Duplicate check-in -> 422
        $this->post('/api/v1/guru/absensi/check-in', [
            'latitude' => $setting->latitude,
            'longitude' => $setting->longitude,
            'foto' => UploadedFile::fake()->image('selfie-dup.jpg', 300, 300),
        ], ['Accept' => 'application/json'])->assertStatus(422);

        // Check-out outside radius -> 422
        $this->post('/api/v1/guru/absensi/check-out', [
            'latitude' => $setting->latitude + 0.05,
            'longitude' => $setting->longitude,
            'foto' => UploadedFile::fake()->image('selfie-out-far.jpg', 300, 300),
        ], ['Accept' => 'application/json'])->assertStatus(422);

        // Valid check-out -> 200
        $this->post('/api/v1/guru/absensi/check-out', [
            'latitude' => $setting->latitude,
            'longitude' => $setting->longitude,
            'foto' => UploadedFile::fake()->image('selfie-out.jpg', 300, 300),
        ], ['Accept' => 'application/json'])->assertOk();

        // Duplicate check-out -> 422
        $this->post('/api/v1/guru/absensi/check-out', [
            'latitude' => $setting->latitude,
            'longitude' => $setting->longitude,
            'foto' => UploadedFile::fake()->image('selfie-out-dup.jpg', 300, 300),
        ], ['Accept' => 'application/json'])->assertStatus(422);

        // Protected media access
        $this->actingAsUser($guruUser);
        $this->get("/api/v1/media/absensi-guru/{$absensiId}/masuk")->assertOk();

        $this->actingAsUser($adminUser);
        $this->get("/api/v1/media/absensi-guru/{$absensiId}/masuk")->assertOk();

        $this->actingAsUser($kepsekUser);
        $this->get("/api/v1/media/absensi-guru/{$absensiId}/masuk")->assertOk();

        $this->actingAsUser($otherGuruUser);
        $this->get("/api/v1/media/absensi-guru/{$absensiId}/masuk")->assertForbidden();

        $this->actingAsUser($santriUser);
        $this->get("/api/v1/media/absensi-guru/{$absensiId}/masuk")->assertForbidden();
    }

    public function test_guru_scan_qr_and_manual_input_rules(): void
    {
        $guruUser = User::query()->where('email', 'guru@pondok.test')->firstOrFail();
        $guru = $guruUser->guru;
        $assignedKelasIds = $guru->assignedKelasIds();

        $assignedSantri = Santri::query()->whereIn('kelas_id', $assignedKelasIds)->firstOrFail();
        $otherSantri = Santri::query()->whereNotIn('kelas_id', $assignedKelasIds)->firstOrFail();

        // Reset today's attendance for assigned santri
        $assignedSantri->absensiSantris()->whereDate('tanggal', today())->forceDelete();

        $this->actingAsUser($guruUser);

        // Invalid token -> 422
        $this->postJson('/api/v1/guru/santri-absensi/scan', [
            'token' => 'token-palsu-tidak-valid',
            'mode' => 'datang',
        ])->assertStatus(422);

        // Unassigned class -> 403
        $otherToken = QrToken::query()->where('santri_id', $otherSantri->id)->where('is_active', true)->firstOrFail();
        $this->postJson('/api/v1/guru/santri-absensi/scan', [
            'token' => $otherToken->token,
            'mode' => 'datang',
        ])->assertForbidden();

        // Pulang before datang -> 422
        $validToken = QrToken::query()->where('santri_id', $assignedSantri->id)->where('is_active', true)->firstOrFail();
        $this->postJson('/api/v1/guru/santri-absensi/scan', [
            'token' => $validToken->token,
            'mode' => 'pulang',
        ])->assertStatus(422);

        // Valid datang -> 200
        $this->postJson('/api/v1/guru/santri-absensi/scan', [
            'token' => $validToken->token,
            'mode' => 'datang',
        ])->assertOk()->assertJsonPath('data.santri.id', $assignedSantri->id);

        // Duplicate datang -> 422
        $this->postJson('/api/v1/guru/santri-absensi/scan', [
            'token' => $validToken->token,
            'mode' => 'datang',
        ])->assertStatus(422);

        // Valid pulang -> 200
        $this->postJson('/api/v1/guru/santri-absensi/scan', [
            'token' => $validToken->token,
            'mode' => 'pulang',
        ])->assertOk();

        // Duplicate pulang -> 422
        $this->postJson('/api/v1/guru/santri-absensi/scan', [
            'token' => $validToken->token,
            'mode' => 'pulang',
        ])->assertStatus(422);

        // Manual input: unassigned -> 403
        $this->postJson('/api/v1/guru/santri-absensi/manual', [
            'santri_id' => $otherSantri->id,
            'status' => 'sakit',
        ])->assertForbidden();

        // Manual input: assigned -> 200
        $this->postJson('/api/v1/guru/santri-absensi/manual', [
            'santri_id' => $assignedSantri->id,
            'status' => 'izin',
            'keterangan' => 'Izin keperluan keluarga.',
        ])->assertOk()->assertJsonPath('data.status', 'izin');
    }
}
