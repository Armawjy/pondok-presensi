<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PertemuanPelajaran extends Model
{
    protected $table = 'pertemuan_pelajarans';

    protected $fillable = [
        'jadwal_id',
        'guru_id',
        'kelas_id',
        'mata_pelajaran_id',
        'tahun_ajaran_id',
        'semester_id',
        'pertemuan_ke',
        'tanggal',
        'jam_mulai_aktual',
        'jam_selesai_aktual',
        'batas_tepat_waktu_menit',
        'batas_alfa_menit',
        'batas_alfa_at',
        'auto_alfa_applied_at',
        'materi',
        'catatan',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'tanggal' => 'date',
            'pertemuan_ke' => 'integer',
            'batas_tepat_waktu_menit' => 'integer',
            'batas_alfa_menit' => 'integer',
            'batas_alfa_at' => 'datetime',
            'auto_alfa_applied_at' => 'datetime',
        ];
    }

    public function jadwal(): BelongsTo
    {
        return $this->belongsTo(Jadwal::class);
    }

    public function guru(): BelongsTo
    {
        return $this->belongsTo(Guru::class);
    }

    public function kelas(): BelongsTo
    {
        return $this->belongsTo(Kelas::class);
    }

    public function mataPelajaran(): BelongsTo
    {
        return $this->belongsTo(MataPelajaran::class);
    }

    public function tahunAjaran(): BelongsTo
    {
        return $this->belongsTo(TahunAjaran::class);
    }

    public function semester(): BelongsTo
    {
        return $this->belongsTo(Semester::class);
    }

    public function presensis(): HasMany
    {
        return $this->hasMany(PresensiPertemuan::class, 'pertemuan_pelajaran_id');
    }
}
