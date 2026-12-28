<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('presensi_ibadah', function (Blueprint $table) {
            $table->id();
            $table->foreignId('santri_id')
                ->constrained('santris')
                ->cascadeOnDelete();
            $table->foreignId('kelas_id')
                ->nullable()
                ->constrained('kelas')
                ->nullOnDelete();
            $table->foreignId('jadwal_ibadah_id')
                ->constrained('jadwal_ibadah')
                ->restrictOnDelete();
            $table->string('jenis_kegiatan', 50)->index(); // Sholat Dhuha | Sholat Dzuhur
            $table->foreignId('guru_id')
                ->nullable()
                ->constrained('gurus')
                ->nullOnDelete();
            $table->date('tanggal')->index();
            $table->timestamp('waktu_presensi')->nullable();
            $table->string('status', 20)->index(); // hadir | tidak_hadir
            $table->text('keterangan')->nullable();
            $table->string('metode_presensi', 20); // qr | manual
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['santri_id', 'jadwal_ibadah_id', 'tanggal'], 'presensi_ibadah_santri_jadwal_tgl_unique');
            $table->unique(['santri_id', 'jenis_kegiatan', 'tanggal'], 'presensi_ibadah_santri_kegiatan_tgl_unique');
            $table->index(['tanggal', 'jenis_kegiatan', 'status'], 'presensi_ibadah_tgl_kegiatan_status_idx');
            $table->index(['kelas_id', 'tanggal'], 'presensi_ibadah_kelas_tgl_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('presensi_ibadah');
    }
};
