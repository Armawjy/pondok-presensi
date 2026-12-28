<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pengajuan_izins', function (Blueprint $table) {
            $table->id();
            $table->string('pemohon_type', 20)->index(); // guru | santri
            $table->foreignId('guru_id')
                ->nullable()
                ->constrained('gurus')
                ->cascadeOnDelete();
            $table->foreignId('santri_id')
                ->nullable()
                ->constrained('santris')
                ->cascadeOnDelete();
            $table->string('jenis_izin', 30)->index(); // sakit | dinas_luar | cuti | izin_pulang
            $table->date('tanggal_mulai')->index();
            $table->date('tanggal_selesai')->index();
            $table->text('alasan');
            $table->string('lampiran_path', 255)->nullable();
            $table->string('status', 20)->default('menunggu')->index(); // menunggu | disetujui | ditolak
            $table->foreignId('diproses_oleh_user_id')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->timestamp('diproses_at')->nullable();
            $table->text('catatan_keputusan')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['pemohon_type', 'status']);
            $table->index(['guru_id', 'tanggal_mulai']);
            $table->index(['santri_id', 'tanggal_mulai']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pengajuan_izins');
    }
};
