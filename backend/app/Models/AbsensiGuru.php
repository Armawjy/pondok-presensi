<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class AbsensiGuru extends Model
{
    use SoftDeletes;

    protected $table = 'absensi_gurus';

    protected $fillable = [
        'guru_id',
        'tanggal',
        'waktu_masuk',
        'waktu_pulang',
        'status',
        'menit_terlambat',
        'lat_masuk',
        'lng_masuk',
        'jarak_masuk_meter',
        'foto_masuk',
        'lat_pulang',
        'lng_pulang',
        'jarak_pulang_meter',
        'foto_pulang',
        'keterangan',
    ];

    protected function casts(): array
    {
        return [
            'tanggal' => 'date',
            'waktu_masuk' => 'datetime',
            'waktu_pulang' => 'datetime',
            'menit_terlambat' => 'integer',
            'lat_masuk' => 'float',
            'lng_masuk' => 'float',
            'jarak_masuk_meter' => 'integer',
            'lat_pulang' => 'float',
            'lng_pulang' => 'float',
            'jarak_pulang_meter' => 'integer',
        ];
    }

    public function guru(): BelongsTo
    {
        return $this->belongsTo(Guru::class);
    }
}
