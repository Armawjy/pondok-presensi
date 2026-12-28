<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class JadwalIbadahHistory extends Model
{
    public $timestamps = false;

    protected $table = 'jadwal_ibadah_histories';

    protected $fillable = [
        'jadwal_ibadah_id',
        'changed_by',
        'aksi',
        'old_values',
        'new_values',
        'catatan',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'old_values' => 'array',
            'new_values' => 'array',
            'created_at' => 'datetime',
        ];
    }

    public function jadwalIbadah(): BelongsTo
    {
        return $this->belongsTo(JadwalIbadah::class);
    }

    public function changedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'changed_by');
    }
}
