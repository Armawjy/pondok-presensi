<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('jadwal_ibadah', function (Blueprint $table) {
            $table->id();
            $table->string('nama_kegiatan', 50)->index(); // Sholat Dhuha | Sholat Dzuhur
            $table->json('hari');
            $table->time('jam_mulai');
            $table->time('jam_selesai');
            $table->boolean('status_aktif')->default(true)->index();
            $table->text('keterangan')->nullable();
            $table->foreignId('created_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->foreignId('updated_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('jadwal_ibadah_kelas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('jadwal_ibadah_id')
                ->constrained('jadwal_ibadah')
                ->cascadeOnDelete();
            $table->foreignId('kelas_id')
                ->constrained('kelas')
                ->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['jadwal_ibadah_id', 'kelas_id']);
        });

        Schema::create('jadwal_ibadah_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('jadwal_ibadah_id')
                ->constrained('jadwal_ibadah')
                ->cascadeOnDelete();
            $table->foreignId('changed_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->string('aksi', 30);
            $table->json('old_values')->nullable();
            $table->json('new_values')->nullable();
            $table->text('catatan')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['jadwal_ibadah_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('jadwal_ibadah_histories');
        Schema::dropIfExists('jadwal_ibadah_kelas');
        Schema::dropIfExists('jadwal_ibadah');
    }
};
