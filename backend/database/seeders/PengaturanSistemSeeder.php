<?php

namespace Database\Seeders;

use App\Models\PengaturanSistem;
use Illuminate\Database\Seeder;

class PengaturanSistemSeeder extends Seeder
{
    public function run(): void
    {
        PengaturanSistem::query()->updateOrCreate(
            ['id' => 1],
            [
                'nama_pondok' => 'Pondok Pesantren Ulul Albab Makassar',
                'alamat_pondok' => 'Jl. Dg. Ramang (WG2C+GWW), Sudiang Raya, Kec. Biringkanaya, Kota Makassar, Sulawesi Selatan 90552',
                'latitude' => -5.0986375,
                'longitude' => 119.5223281,
                'radius_meter' => 150,
                'jam_masuk' => '07:00:00',
                'jam_pulang' => '14:30:00',
                'batas_keterlambatan_menit' => 15,
                'hari_aktif' => ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'],
            ],
        );
    }
}
