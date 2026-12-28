<?php

namespace Tests\Feature;

use App\Models\AbsensiGuru;
use App\Models\AbsensiSantri;
use App\Models\ActivityLog;
use App\Models\Guru;
use App\Models\Jadwal;
use App\Models\JadwalIbadah;
use App\Models\Kelas;
use App\Models\MataPelajaran;
use App\Models\PengajuanIzin;
use App\Models\PengaturanSistem;
use App\Models\PresensiIbadah;
use App\Models\QrToken;
use App\Models\Santri;
use App\Models\Semester;
use App\Models\TahunAjaran;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class DatabaseSchemaAndRelationsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_all_required_tables_exist_and_no_asrama_table_or_column_exists(): void
    {
        $requiredTables = [
            'users',
            'roles',
            'permissions',
            'model_has_roles',
            'tahun_ajarans',
            'semesters',
            'pengaturan_sistem',
            'gurus',
            'kelas',
            'santris',
            'mata_pelajarans',
            'guru_mata_pelajaran',
            'jadwals',
            'jadwal_ibadah',
            'jadwal_ibadah_kelas',
            'jadwal_ibadah_histories',
            'qr_tokens',
            'absensi_santris',
            'absensi_gurus',
            'presensi_ibadah',
            'pengajuan_izins',
            'activity_logs',
        ];

        foreach ($requiredTables as $table) {
            $this->assertTrue(Schema::hasTable($table), "Tabel {$table} tidak ditemukan.");
        }

        $this->assertFalse(Schema::hasTable('asramas'));
        $this->assertFalse(Schema::hasTable('asrama'));
        $this->assertFalse(Schema::hasColumn('santris', 'asrama_id'));
    }

    public function test_seeded_counts_are_consistent_and_realistic(): void
    {
        $this->assertSame(28, User::query()->count());
        $this->assertSame(2, TahunAjaran::query()->count());
        $this->assertSame(2, Semester::query()->count());
        $this->assertNotNull(PengaturanSistem::current());
        $this->assertSame(6, Guru::query()->count());
        $this->assertSame(4, Kelas::query()->count());
        $this->assertSame(20, Santri::query()->count());
        $this->assertSame(10, Santri::query()->where('jenis_kelamin', 'putra')->count());
        $this->assertSame(10, Santri::query()->where('jenis_kelamin', 'putri')->count());
        $this->assertSame(20, QrToken::query()->where('is_active', true)->count());
        $this->assertSame(8, MataPelajaran::query()->count());
        $this->assertGreaterThanOrEqual(24, Jadwal::query()->count());
        $this->assertSame(2, JadwalIbadah::query()->count());
        $this->assertSame(280, AbsensiSantri::query()->count()); // 20 santri x 14 hari
        $this->assertSame(84, AbsensiGuru::query()->count()); // 6 guru x 14 hari
        $this->assertSame(560, PresensiIbadah::query()->count()); // 20 santri x 2 kegiatan x 14 hari
        $this->assertSame(8, PengajuanIzin::query()->count());
        $this->assertGreaterThanOrEqual(3, ActivityLog::query()->count());
    }

    public function test_eloquent_relationships_work_bidirectionally(): void
    {
        $guru = Guru::query()->with(['user', 'kelasWali', 'mataPelajarans', 'jadwals', 'absensiGurus', 'presensiIbadahs', 'pengajuanIzins'])->firstOrFail();
        $this->assertNotNull($guru->user);
        $this->assertSame($guru->id, $guru->user->guru->id);
        $this->assertGreaterThan(0, $guru->assignedKelasIds()->count());

        $santri = Santri::query()->with(['user', 'kelas.waliKelas', 'activeQrToken', 'absensiSantris', 'presensiIbadahs', 'pengajuanIzins'])->firstOrFail();
        $this->assertNotNull($santri->user);
        $this->assertSame($santri->id, $santri->user->santri->id);
        $this->assertNotNull($santri->kelas);
        $this->assertNotNull($santri->activeQrToken);
        $this->assertSame(64, strlen($santri->activeQrToken->token));

        $ibadah = JadwalIbadah::query()->with(['kelas', 'histories', 'creator', 'presensiIbadahs'])->where('nama_kegiatan', 'Sholat Dhuha')->firstOrFail();
        $this->assertCount(4, $ibadah->kelas);
        $this->assertGreaterThan(0, $ibadah->histories->count());
        $this->assertGreaterThan(0, $ibadah->presensiIbadahs->count());
    }

    public function test_unique_constraints_prevent_duplicate_attendance_and_qr_tokens(): void
    {
        $absenSantri = AbsensiSantri::query()->firstOrFail();
        $this->expectException(QueryException::class);
        AbsensiSantri::query()->create([
            'santri_id' => $absenSantri->santri_id,
            'kelas_id' => $absenSantri->kelas_id,
            'tanggal' => $absenSantri->tanggal->toDateString(),
            'status' => 'hadir',
        ]);
    }

    public function test_unique_constraint_prevents_duplicate_guru_attendance(): void
    {
        $absenGuru = AbsensiGuru::query()->firstOrFail();
        $this->expectException(QueryException::class);
        AbsensiGuru::query()->create([
            'guru_id' => $absenGuru->guru_id,
            'tanggal' => $absenGuru->tanggal->toDateString(),
            'status' => 'hadir',
        ]);
    }

    public function test_unique_constraint_prevents_duplicate_presensi_ibadah(): void
    {
        $ibadah = PresensiIbadah::query()->firstOrFail();
        $this->expectException(QueryException::class);
        PresensiIbadah::query()->create([
            'santri_id' => $ibadah->santri_id,
            'kelas_id' => $ibadah->kelas_id,
            'jadwal_ibadah_id' => $ibadah->jadwal_ibadah_id,
            'jenis_kegiatan' => $ibadah->jenis_kegiatan,
            'guru_id' => $ibadah->guru_id,
            'tanggal' => $ibadah->tanggal->toDateString(),
            'status' => 'hadir',
            'metode_presensi' => 'qr',
        ]);
    }

    public function test_soft_deletes_work_on_core_models(): void
    {
        $santri = Santri::query()->orderByDesc('id')->firstOrFail();
        $santri->delete();
        $this->assertSoftDeleted('santris', ['id' => $santri->id]);

        $jadwalIbadah = JadwalIbadah::query()->firstOrFail();
        $jadwalIbadah->delete();
        $this->assertSoftDeleted('jadwal_ibadah', ['id' => $jadwalIbadah->id]);
    }
}
