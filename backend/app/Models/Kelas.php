<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Kelas extends Model
{
    use SoftDeletes;

    protected $table = 'kelas';

    protected $fillable = [
        'kode',
        'nama',
        'tingkat',
        'kelompok_gender',
        'wali_kelas_id',
        'tahun_ajaran_id',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    public function waliKelas(): BelongsTo
    {
        return $this->belongsTo(Guru::class, 'wali_kelas_id');
    }

    public function tahunAjaran(): BelongsTo
    {
        return $this->belongsTo(TahunAjaran::class);
    }

    public function santris(): HasMany
    {
        return $this->hasMany(Santri::class);
    }

    public function jadwals(): HasMany
    {
        return $this->hasMany(Jadwal::class);
    }

    public function jadwalIbadahs(): BelongsToMany
    {
        return $this->belongsToMany(JadwalIbadah::class, 'jadwal_ibadah_kelas')
            ->withTimestamps();
    }

    public function absensiSantris(): HasMany
    {
        return $this->hasMany(AbsensiSantri::class);
    }

    public function presensiIbadahs(): HasMany
    {
        return $this->hasMany(PresensiIbadah::class);
    }
}
