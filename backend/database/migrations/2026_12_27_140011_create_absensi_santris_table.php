<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('absensi_santris', function (Blueprint $table) {
            $table->id();
            $table->foreignId('santri_id')
                ->constrained('santris')
                ->cascadeOnDelete();
            $table->foreignId('kelas_id')
                ->nullable()
                ->constrained('kelas')
                ->nullOnDelete();
            $table->date('tanggal')->index();
            $table->timestamp('waktu_datang')->nullable();
            $table->timestamp('waktu_pulang')->nullable();
            $table->string('status', 20)->index(); // hadir | terlambat | sakit | izin | alfa | izin_pulang
            $table->unsignedSmallInteger('menit_terlambat')->default(0);
            $table->string('metode_datang', 20)->nullable(); // qr | manual | izin
            $table->string('metode_pulang', 20)->nullable(); // qr | manual | izin
            $table->foreignId('scanned_datang_by_guru_id')
                ->nullable()
                ->constrained('gurus')
                ->nullOnDelete();
            $table->foreignId('scanned_pulang_by_guru_id')
                ->nullable()
                ->constrained('gurus')
                ->nullOnDelete();
            $table->foreignId('diinput_oleh_user_id')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->text('keterangan')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['santri_id', 'tanggal']);
            $table->index(['tanggal', 'status']);
            $table->index(['kelas_id', 'tanggal']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('absensi_santris');
    }
};
