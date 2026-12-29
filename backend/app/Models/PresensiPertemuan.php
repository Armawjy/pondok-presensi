<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PresensiPertemuan extends Model
{
    protected $table = 'presensi_pertemuans';

    protected $fillable = [
        'pertemuan_pelajaran_id',
        'santri_id',
        'guru_id',
        'status',
        'waktu_presensi',
        'metode_presensi',
        'keterangan',
    ];

    public function pertemuan(): BelongsTo
    {
        return $this->belongsTo(PertemuanPelajaran::class, 'pertemuan_pelajaran_id');
    }

    public function santri(): BelongsTo
    {
        return $this->belongsTo(Santri::class);
    }

    public function guru(): BelongsTo
    {
        return $this->belongsTo(Guru::class);
    }
}
