<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Jadwal extends Model
{
    use SoftDeletes;

    protected $table = 'jadwals';

    protected $fillable = [
        'mata_pelajaran_id',
        'guru_id',
        'kelas_id',
        'tahun_ajaran_id',
        'semester_id',
        'hari',
        'jam_mulai',
        'jam_selesai',
        'target_pertemuan',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'target_pertemuan' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function mataPelajaran(): BelongsTo
    {
        return $this->belongsTo(MataPelajaran::class);
    }

    public function guru(): BelongsTo
    {
        return $this->belongsTo(Guru::class);
    }

    public function kelas(): BelongsTo
    {
        return $this->belongsTo(Kelas::class);
    }

    public function tahunAjaran(): BelongsTo
    {
        return $this->belongsTo(TahunAjaran::class);
    }

    public function semester(): BelongsTo
    {
        return $this->belongsTo(Semester::class);
    }

    public function pertemuanPelajarans(): HasMany
    {
        return $this->hasMany(PertemuanPelajaran::class);
    }
}
