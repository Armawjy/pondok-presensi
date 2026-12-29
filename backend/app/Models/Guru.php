<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Collection;

class Guru extends Model
{
    use SoftDeletes;

    protected $table = 'gurus';

    protected $fillable = [
        'user_id',
        'nip',
        'nama',
        'jenis_kelamin',
        'spesialisasi_mapel',
        'no_hp',
        'status_kepegawaian',
        'foto',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function kelasWali(): HasMany
    {
        return $this->hasMany(Kelas::class, 'wali_kelas_id');
    }

    public function mataPelajarans(): BelongsToMany
    {
        return $this->belongsToMany(MataPelajaran::class, 'guru_mata_pelajaran')
            ->withTimestamps();
    }

    public function jadwals(): HasMany
    {
        return $this->hasMany(Jadwal::class);
    }

    public function absensiGurus(): HasMany
    {
        return $this->hasMany(AbsensiGuru::class);
    }

    public function presensiIbadahs(): HasMany
    {
        return $this->hasMany(PresensiIbadah::class);
    }

    public function pertemuanPelajarans(): HasMany
    {
        return $this->hasMany(PertemuanPelajaran::class);
    }

    public function pengajuanIzins(): HasMany
    {
        return $this->hasMany(PengajuanIzin::class);
    }

    /**
     * Kelas IDs assigned to this teacher (homeroom + active teaching schedules).
     *
     * @return Collection<int, int>
     */
    public function assignedKelasIds(): Collection
    {
        $waliIds = $this->kelasWali()->pluck('id');
        $teachingIds = $this->jadwals()->where('is_active', true)->distinct()->pluck('kelas_id');

        return $waliIds->merge($teachingIds)->unique()->values();
    }
}
