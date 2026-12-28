<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('santris', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')
                ->nullable()
                ->unique()
                ->constrained('users')
                ->nullOnDelete();
            $table->foreignId('kelas_id')
                ->nullable()
                ->constrained('kelas')
                ->nullOnDelete();
            $table->string('nis', 30)->unique();
            $table->string('nama_lengkap', 150)->index();
            $table->string('jenis_kelamin', 10)->index(); // putra | putri
            $table->string('no_hp_wali', 25)->nullable();
            $table->string('foto', 255)->nullable();
            $table->boolean('status_aktif')->default(true)->index();
            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('santris');
    }
};
