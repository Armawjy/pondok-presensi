<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class JadwalIbadah extends Model
{
    use SoftDeletes;

    protected $table = 'jadwal_ibadah';

    protected $fillable = [
        'nama_kegiatan',
        'hari',
        'jam_mulai',
        'jam_selesai',
        'status_aktif',
        'keterangan',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'hari' => 'array',
            'status_aktif' => 'boolean',
        ];
    }

    public function kelas(): BelongsToMany
    {
        return $this->belongsToMany(Kelas::class, 'jadwal_ibadah_kelas')
            ->withTimestamps();
    }

    public function presensiIbadahs(): HasMany
    {
        return $this->hasMany(PresensiIbadah::class);
    }

    public function histories(): HasMany
    {
        return $this->hasMany(JadwalIbadahHistory::class)->latest('created_at');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status_aktif', true);
    }
}
