<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class AbsensiSantri extends Model
{
    use SoftDeletes;

    protected $table = 'absensi_santris';

    protected $fillable = [
        'santri_id',
        'kelas_id',
        'tanggal',
        'waktu_datang',
        'waktu_pulang',
        'status',
        'menit_terlambat',
        'metode_datang',
        'metode_pulang',
        'scanned_datang_by_guru_id',
        'scanned_pulang_by_guru_id',
        'diinput_oleh_user_id',
        'keterangan',
    ];

    protected function casts(): array
    {
        return [
            'tanggal' => 'date',
            'waktu_datang' => 'datetime',
            'waktu_pulang' => 'datetime',
            'menit_terlambat' => 'integer',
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

    public function scannedDatangByGuru(): BelongsTo
    {
        return $this->belongsTo(Guru::class, 'scanned_datang_by_guru_id');
    }

    public function scannedPulangByGuru(): BelongsTo
    {
        return $this->belongsTo(Guru::class, 'scanned_pulang_by_guru_id');
    }

    public function diinputOlehUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'diinput_oleh_user_id');
    }
}
