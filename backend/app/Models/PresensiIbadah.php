<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class PresensiIbadah extends Model
{
    use SoftDeletes;

    protected $table = 'presensi_ibadah';

    protected $fillable = [
        'santri_id',
        'kelas_id',
        'jadwal_ibadah_id',
        'jenis_kegiatan',
        'guru_id',
        'tanggal',
        'waktu_presensi',
        'status',
        'keterangan',
        'metode_presensi',
    ];

    protected function casts(): array
    {
        return [
            'tanggal' => 'date',
            'waktu_presensi' => 'datetime',
        ];
    }

    public function santri(): BelongsTo
    {
        return $this->belongsTo(Santri::class);
    }

    public function kelas(): BelongsTo
    {
        return $this->belongsTo(Kelas::class);
    }

    public function jadwalIbadah(): BelongsTo
    {
        return $this->belongsTo(JadwalIbadah::class);
    }

    public function guru(): BelongsTo
    {
        return $this->belongsTo(Guru::class);
    }
}
