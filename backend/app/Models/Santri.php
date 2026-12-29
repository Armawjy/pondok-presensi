<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

class Santri extends Model
{
    use SoftDeletes;

    protected $table = 'santris';

    protected $fillable = [
        'user_id',
        'kelas_id',
        'nis',
        'nama_lengkap',
        'jenis_kelamin',
        'no_hp_wali',
        'foto',
        'status_aktif',
    ];

    protected function casts(): array
    {
        return [
            'status_aktif' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function kelas(): BelongsTo
    {
        return $this->belongsTo(Kelas::class);
    }

    public function qrTokens(): HasMany
    {
        return $this->hasMany(QrToken::class);
    }

    public function activeQrToken(): HasOne
    {
        return $this->hasOne(QrToken::class)
            ->where('is_active', true)
            ->latestOfMany('generated_at');
    }

    public function absensiSantris(): HasMany
    {
        return $this->hasMany(AbsensiSantri::class);
    }

    public function presensiIbadahs(): HasMany
    {
        return $this->hasMany(PresensiIbadah::class);
    }

    public function presensiPertemuans(): HasMany
    {
        return $this->hasMany(PresensiPertemuan::class);
    }

    public function pengajuanIzins(): HasMany
    {
        return $this->hasMany(PengajuanIzin::class);
    }
}
