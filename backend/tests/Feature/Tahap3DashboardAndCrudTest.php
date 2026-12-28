<?php

namespace Tests\Feature;

use App\Models\Guru;
use App\Models\JadwalIbadah;
use App\Models\Kelas;
use App\Models\MataPelajaran;
use App\Models\QrToken;
use App\Models\Santri;
use App\Models\Semester;
use App\Models\TahunAjaran;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class Tahap3DashboardAndCrudTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    private function actingAsRole(string $role): User
    {
        $user = User::query()->role($role)->firstOrFail();
        $token = $user->createToken('test')->plainTextToken;
        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer '.$token);

        return $user;
    }

    public function test_all_four_role_dashboards_return_real_database_data(): void
    {
        // Admin 7 & 30 days
        $this->actingAsRole('admin');
        $this->getJson('/api/v1/admin/dashboard?days=7')
            ->assertOk()
            ->assertJsonPath('data.stats.total_santri_putra', 10)
            ->assertJsonPath('data.stats.total_santri_putri', 10)
            ->assertJsonPath('data.stats.total_guru', 6)
            ->assertJsonPath('data.stats.total_kelas', 4)
            ->assertJsonCount(7, 'data.chart');

        $this->getJson('/api/v1/admin/dashboard?days=30')
            ->assertOk()
            ->assertJsonCount(30, 'data.chart');

        // Kepsek with gender filter
        $this->actingAsRole('kepsek');
        foreach (['semua', 'putra', 'putri'] as $gender) {
            $this->getJson("/api/v1/kepsek/dashboard?gender={$gender}&days=14")
                ->assertOk()
                ->assertJsonPath('data.gender', $gender)
                ->assertJsonStructure([
                    'data' => [
                        'persentase' => ['kehadiran_guru', 'kehadiran_santri', 'sholat_dhuha', 'sholat_dzuhur'],
                        'chart',
                        'lists' => ['guru_terlambat', 'santri_sering_alfa', 'santri_sering_terlambat', 'santri_tidak_ibadah'],
                    ],
                ]);
        }

        // Guru
        $this->actingAsRole('guru');
        $this->getJson('/api/v1/guru/dashboard')
            ->assertOk()
            ->assertJsonPath('data.linked', true)
            ->assertJsonStructure([
                'data' => [
                    'profile', 'kelas_binaan', 'jadwal_mengajar_hari_ini',
                    'jadwal_ibadah_hari_ini', 'riwayat_absensi', 'pengajuan_izin',
                ],
            ]);

        // Santri dashboard + portal endpoints
        $this->actingAsRole('santri');
        $this->getJson('/api/v1/santri/dashboard')
            ->assertOk()
            ->assertJsonPath('data.linked', true)
            ->assertJsonPath('data.profile.has_active_qr', true);

        $this->getJson('/api/v1/santri/jadwal')
            ->assertOk()
            ->assertJsonStructure(['data' => ['kelas', 'items']]);

        $this->getJson('/api/v1/santri/riwayat-kehadiran')
            ->assertOk()
            ->assertJsonStructure(['data' => ['bulan', 'summary', 'items']]);

        $this->getJson('/api/v1/santri/ibadah')
            ->assertOk()
            ->assertJsonStructure(['data' => ['bulan', 'jadwal', 'summary', 'items']]);
    }

    public function test_non_admin_roles_cannot_access_admin_crud_endpoints(): void
    {
        foreach (['kepsek', 'guru', 'santri'] as $role) {
            $this->actingAsRole($role);
            $this->getJson('/api/v1/admin/santris')->assertForbidden();
            $this->getJson('/api/v1/admin/gurus')->assertForbidden();
            $this->getJson('/api/v1/admin/kelas')->assertForbidden();
            $this->getJson('/api/v1/admin/jadwal-ibadah')->assertForbidden();
            $this->getJson('/api/v1/admin/pengaturan')->assertForbidden();
            $this->getJson('/api/v1/admin/users')->assertForbidden();
        }
    }

    public function test_admin_santri_crud_and_qr_token_regeneration(): void
    {
        $this->actingAsRole('admin');
        $kelasPutra = Kelas::query()->where('kelompok_gender', 'putra')->firstOrFail();
        $kelasPutri = Kelas::query()->where('kelompok_gender', 'putri')->firstOrFail();

        // Reject gender mismatch
        $this->postJson('/api/v1/admin/santris', [
            'nis' => '20269991',
            'nama_lengkap' => 'Santri Mismatch',
            'jenis_kelamin' => 'putra',
            'kelas_id' => $kelasPutri->id,
        ])->assertUnprocessable();

        // Create santri -> auto generates active QR token
        $create = $this->postJson('/api/v1/admin/santris', [
            'nis' => '20269991',
            'nama_lengkap' => 'Santri Baru Uji',
            'jenis_kelamin' => 'putra',
            'kelas_id' => $kelasPutra->id,
            'no_hp_wali' => '081234567890',
        ])->assertCreated();

        $santriId = $create->json('data.id');
        $oldToken = QrToken::query()->where('santri_id', $santriId)->where('is_active', true)->firstOrFail();

        // Regenerate QR
        $this->postJson("/api/v1/admin/santris/{$santriId}/regenerate-qr")->assertOk();
        $this->assertFalse($oldToken->fresh()->is_active);
        $this->assertSame(1, QrToken::query()->where('santri_id', $santriId)->where('is_active', true)->count());

        // Update
        $this->putJson("/api/v1/admin/santris/{$santriId}", [
            'nis' => '20269991',
            'nama_lengkap' => 'Santri Baru Updated',
            'jenis_kelamin' => 'putra',
            'kelas_id' => $kelasPutra->id,
            'status_aktif' => false,
        ])->assertOk()->assertJsonPath('data.nama_lengkap', 'Santri Baru Updated');

        // Delete (soft delete)
        $this->deleteJson("/api/v1/admin/santris/{$santriId}")->assertOk();
        $this->assertSoftDeleted('santris', ['id' => $santriId]);
    }

    public function test_admin_guru_kelas_mapel_and_jadwal_crud(): void
    {
        $this->actingAsRole('admin');
        $mapel = MataPelajaran::query()->firstOrFail();
        $ta = TahunAjaran::query()->where('is_active', true)->firstOrFail();
        $semester = Semester::query()->where('is_active', true)->firstOrFail();

        // Guru create with mapel sync
        $guruRes = $this->postJson('/api/v1/admin/gurus', [
            'nip' => '199900001111222233',
            'nama' => 'Ustadz Baru Uji',
            'jenis_kelamin' => 'putra',
            'status_kepegawaian' => 'honorer',
            'mata_pelajaran_ids' => [$mapel->id],
        ])->assertCreated();
        $guruId = $guruRes->json('data.id');
        $this->assertSame(1, Guru::query()->findOrFail($guruId)->mataPelajarans()->count());

        // Kelas create + assign santris validation
        $kelasRes = $this->postJson('/api/v1/admin/kelas', [
            'kode' => '9A-PA',
            'nama' => 'IX-A Putra',
            'tingkat' => 'IX',
            'kelompok_gender' => 'putra',
            'wali_kelas_id' => $guruId,
            'tahun_ajaran_id' => $ta->id,
        ])->assertCreated();
        $kelasId = $kelasRes->json('data.id');

        $santriPutri = Santri::query()->where('jenis_kelamin', 'putri')->firstOrFail();
        $this->postJson("/api/v1/admin/kelas/{$kelasId}/assign-santris", [
            'santri_ids' => [$santriPutri->id],
        ])->assertUnprocessable();

        $santriPutra = Santri::query()->where('jenis_kelamin', 'putra')->firstOrFail();
        $this->postJson("/api/v1/admin/kelas/{$kelasId}/assign-santris", [
            'santri_ids' => [$santriPutra->id],
        ])->assertOk();

        // Invalid time range rejected on jadwal
        $this->postJson('/api/v1/admin/jadwals', [
            'mata_pelajaran_id' => $mapel->id,
            'guru_id' => $guruId,
            'kelas_id' => $kelasId,
            'tahun_ajaran_id' => $ta->id,
            'semester_id' => $semester->id,
            'hari' => 'senin',
            'jam_mulai' => '10:00',
            'jam_selesai' => '09:00',
        ])->assertUnprocessable();

        $jadwalRes = $this->postJson('/api/v1/admin/jadwals', [
            'mata_pelajaran_id' => $mapel->id,
            'guru_id' => $guruId,
            'kelas_id' => $kelasId,
            'tahun_ajaran_id' => $ta->id,
            'semester_id' => $semester->id,
            'hari' => 'senin',
            'jam_mulai' => '11:00',
            'jam_selesai' => '12:00',
        ])->assertCreated();
        $jadwalId = $jadwalRes->json('data.id');

        $this->deleteJson("/api/v1/admin/jadwals/{$jadwalId}")->assertOk();
        $this->deleteJson("/api/v1/admin/gurus/{$guruId}")->assertOk();
    }

    public function test_admin_jadwal_ibadah_update_toggle_and_histories(): void
    {
        $this->actingAsRole('admin');
        $dhuha = JadwalIbadah::query()->where('nama_kegiatan', 'Sholat Dhuha')->firstOrFail();
        $kelasIds = Kelas::query()->pluck('id')->all();

        $this->putJson("/api/v1/admin/jadwal-ibadah/{$dhuha->id}", [
            'nama_kegiatan' => 'Sholat Dhuha',
            'hari' => ['senin', 'selasa', 'rabu', 'kamis', 'jumat'],
            'jam_mulai' => '07:20',
            'jam_selesai' => '07:50',
            'status_aktif' => true,
            'keterangan' => 'Penyesuaian jam Dhuha.',
            'kelas_ids' => $kelasIds,
            'catatan' => 'Uji perubahan jam',
        ])->assertOk()->assertJsonPath('data.jam_mulai', '07:20');

        $this->patchJson("/api/v1/admin/jadwal-ibadah/{$dhuha->id}/toggle")
            ->assertOk()
            ->assertJsonPath('data.status_aktif', false);

        $this->getJson("/api/v1/admin/jadwal-ibadah/{$dhuha->id}/histories")
            ->assertOk()
            ->assertJsonCount(3, 'data'); // created + updated + deactivated
    }

    public function test_admin_pengaturan_and_user_management(): void
    {
        $admin = $this->actingAsRole('admin');

        $this->putJson('/api/v1/admin/pengaturan', [
            'nama_pondok' => 'Pondok Uji Modern',
            'alamat_pondok' => 'Jl. Uji No. 1',
            'latitude' => -5.14,
            'longitude' => 119.43,
            'radius_meter' => 200,
            'jam_masuk' => '07:15',
            'jam_pulang' => '14:45',
            'batas_keterlambatan_menit' => 10,
            'hari_aktif' => ['senin', 'selasa', 'rabu', 'kamis', 'jumat'],
        ])->assertOk()->assertJsonPath('data.radius_meter', 200);

        // Cannot deactivate or delete self
        $this->patchJson("/api/v1/admin/users/{$admin->id}/toggle-active")->assertUnprocessable();
        $this->deleteJson("/api/v1/admin/users/{$admin->id}")->assertUnprocessable();

        // Username with spaces returns readable Indonesian message instead of raw key
        $invalidUsernameRes = $this->postJson('/api/v1/admin/users', [
            'name' => 'Ustadz Muhammad Ridwan',
            'username' => 'Ustadz Muhammad Ridwan',
            'email' => 'ridwan_invalid@pondok.test',
            'password' => 'password123',
            'role' => 'guru',
        ])->assertUnprocessable();
        $usernameMsg = (string) ($invalidUsernameRes->json('errors.username.0') ?? '');
        $this->assertStringNotContainsString('validation.alpha_dash', $usernameMsg);
        $this->assertStringContainsString('tanpa spasi', $usernameMsg);

        // Create user + reset password + toggle active
        $newUserRes = $this->postJson('/api/v1/admin/users', [
            'name' => 'Operator Uji',
            'username' => 'operator_uji',
            'email' => 'operator_uji@pondok.test',
            'password' => 'password123',
            'role' => 'kepsek',
        ])->assertCreated();
        $newUserId = $newUserRes->json('data.id');

        $this->postJson("/api/v1/admin/users/{$newUserId}/reset-password", [
            'password' => 'barupass123',
            'password_confirmation' => 'barupass123',
        ])->assertOk();

        $this->assertTrue(Hash::check('barupass123', User::query()->findOrFail($newUserId)->password));

        $this->patchJson("/api/v1/admin/users/{$newUserId}/toggle-active")
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $this->deleteJson("/api/v1/admin/users/{$newUserId}")->assertOk();

        // Deleted user releases unique username & email so they can be reused immediately
        $recreatedUserRes = $this->postJson('/api/v1/admin/users', [
            'name' => 'Operator Uji Ulang',
            'username' => 'operator_uji',
            'email' => 'operator_uji@pondok.test',
            'password' => 'password123',
            'role' => 'kepsek',
        ])->assertCreated();
        $this->assertNotSame($newUserId, $recreatedUserRes->json('data.id'));
    }
}
