<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('gurus', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')
                ->nullable()
                ->unique()
                ->constrained('users')
                ->nullOnDelete();
            $table->string('nip', 30)->unique();
            $table->string('nama', 150)->index();
            $table->string('jenis_kelamin', 10)->index(); // putra | putri
            $table->string('spesialisasi_mapel', 150)->nullable();
            $table->string('no_hp', 25)->nullable();
            $table->string('status_kepegawaian', 30)->default('tetap')->index(); // tetap | honorer | kontrak | pengabdian
            $table->string('foto', 255)->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('gurus');
    }
};
