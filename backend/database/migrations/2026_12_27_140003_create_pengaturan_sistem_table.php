<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pengaturan_sistem', function (Blueprint $table) {
            $table->id();
            $table->string('nama_pondok', 150);
            $table->text('alamat_pondok');
            $table->decimal('latitude', 10, 7);
            $table->decimal('longitude', 10, 7);
            $table->unsignedInteger('radius_meter')->default(150);
            $table->time('jam_masuk')->default('07:00:00');
            $table->time('jam_pulang')->default('14:30:00');
            $table->unsignedSmallInteger('batas_keterlambatan_menit')->default(15);
            $table->json('hari_aktif');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pengaturan_sistem');
    }
};
