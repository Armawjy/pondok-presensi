<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('jadwals', 'target_pertemuan')) {
            Schema::table('jadwals', function (Blueprint $table) {
                $table->unsignedSmallInteger('target_pertemuan')->default(16)->after('jam_selesai');
            });
        }

        Schema::create('pertemuan_pelajarans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('jadwal_id')->constrained('jadwals')->cascadeOnDelete();
            $table->foreignId('guru_id')->constrained('gurus')->cascadeOnDelete();
            $table->foreignId('kelas_id')->constrained('kelas')->cascadeOnDelete();
            $table->foreignId('mata_pelajaran_id')->constrained('mata_pelajarans')->cascadeOnDelete();
            $table->foreignId('tahun_ajaran_id')->constrained('tahun_ajarans')->cascadeOnDelete();
            $table->foreignId('semester_id')->constrained('semesters')->cascadeOnDelete();
            $table->unsignedSmallInteger('pertemuan_ke');
            $table->date('tanggal');
            $table->time('jam_mulai_aktual')->nullable();
            $table->time('jam_selesai_aktual')->nullable();
            $table->string('materi', 255);
            $table->text('catatan')->nullable();
            $table->enum('status', ['berlangsung', 'selesai'])->default('berlangsung');
            $table->timestamps();

            $table->unique(['jadwal_id', 'tanggal'], 'pertemuan_jadwal_tanggal_unique');
            $table->index(['guru_id', 'tanggal']);
            $table->index(['kelas_id', 'semester_id']);
            $table->index(['jadwal_id', 'semester_id']);
        });

        Schema::create('presensi_pertemuans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pertemuan_pelajaran_id')->constrained('pertemuan_pelajarans')->cascadeOnDelete();
            $table->foreignId('santri_id')->constrained('santris')->cascadeOnDelete();
            $table->foreignId('guru_id')->nullable()->constrained('gurus')->nullOnDelete();
            $table->enum('status', ['hadir', 'terlambat', 'sakit', 'izin', 'alfa']);
            $table->time('waktu_presensi')->nullable();
            $table->enum('metode_presensi', ['qr', 'manual'])->default('manual');
            $table->string('keterangan', 255)->nullable();
            $table->timestamps();

            $table->unique(['pertemuan_pelajaran_id', 'santri_id'], 'presensi_pertemuan_santri_unique');
            $table->index(['santri_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('presensi_pertemuans');
        Schema::dropIfExists('pertemuan_pelajarans');

        if (Schema::hasColumn('jadwals', 'target_pertemuan')) {
            Schema::table('jadwals', function (Blueprint $table) {
                $table->dropColumn('target_pertemuan');
            });
        }
    }
};
