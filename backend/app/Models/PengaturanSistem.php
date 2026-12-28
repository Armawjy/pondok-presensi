<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PengaturanSistem extends Model
{
    protected $table = 'pengaturan_sistem';

    protected $fillable = [
        'nama_pondok',
        'alamat_pondok',
        'latitude',
        'longitude',
        'radius_meter',
        'jam_masuk',
        'jam_pulang',
        'batas_keterlambatan_menit',
        'hari_aktif',
    ];

    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'radius_meter' => 'integer',
            'batas_keterlambatan_menit' => 'integer',
            'hari_aktif' => 'array',
        ];
    }

    public static function current(): ?self
    {
        return static::query()->first();
    }
}
