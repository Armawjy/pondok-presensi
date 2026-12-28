<?php

namespace Database\Seeders;

use App\Models\AbsensiGuru;
use App\Models\AbsensiSantri;
use App\Models\ActivityLog;
use App\Models\Guru;
use App\Models\JadwalIbadah;
use App\Models\PengajuanIzin;
use App\Models\PengaturanSistem;
use App\Models\PresensiIbadah;
use App\Models\Santri;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DummyAttendanceSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            $setting = PengaturanSistem::current();
            $baseLat = $setting?->latitude ?? -5.1476650;
            $baseLng = $setting?->longitude ?? 119.4327320;

            $admin = User::query()->where('email', 'admin@pondok.test')->first();
            $kepsek = User::query()->where('email', 'kepsek@pondok.test')->first();
            $gurus = Guru::query()->with('kelasWali')->orderBy('id')->get();
            $santris = Santri::query()->orderBy('id')->get();
            $dhuha = JadwalIbadah::query()->where('nama_kegiatan', 'Sholat Dhuha')->first();
            $dzuhur = JadwalIbadah::query()->where('nama_kegiatan', 'Sholat Dzuhur')->first();

            if ($gurus->isEmpty() || $santris->isEmpty() || ! $dhuha || ! $dzuhur) {
                return;
            }

            // Build last 14 active days (Mon-Sat, excluding Sunday)
            $dates = [];
            $cursor = Carbon::today();
            while (count($dates) < 14) {
                if (! $cursor->isSunday()) {
                    $dates[] = $cursor->copy();
                }
                $cursor->subDay();
            }
            $dates = array_reverse($dates);

            $guruByKelas = [];
            foreach ($gurus as $guru) {
                foreach ($guru->kelasWali as $kelas) {
                    $guruByKelas[$kelas->id] = $guru;
                }
            }
            $fallbackGuru = $gurus->first();

            foreach ($dates as $dayIdx => $date) {
                $tgl = $date->toDateString();

                // 1. Absensi Guru
                foreach ($gurus as $gIdx => $guru) {
                    $roll = ($dayIdx * 7 + $gIdx * 11) % 20;
                    if ($roll === 0) {
                        $status = 'sakit';
                        $masuk = null;
                        $pulang = null;
                        $menitTelat = 0;
                        $lat = null;
                        $lng = null;
                        $jarak = null;
                    } elseif ($roll === 1 && $gIdx >= 2) {
                        $status = 'dinas_luar';
                        $masuk = null;
                        $pulang = null;
                        $menitTelat = 0;
                        $lat = null;
                        $lng = null;
                        $jarak = null;
                    } elseif ($roll <= 4) {
                        $status = 'terlambat';
                        $menitTelat = 18 + ($roll * 5);
                        $masuk = $date->copy()->setTime(7, 0)->addMinutes($menitTelat);
                        $pulang = $date->copy()->setTime(14, 35);
                        $lat = round($baseLat + 0.00025, 7);
                        $lng = round($baseLng - 0.00018, 7);
                        $jarak = 34;
                    } else {
                        $status = 'hadir';
                        $menitTelat = 0;
                        $masuk = $date->copy()->setTime(6, 40 + ($gIdx * 2));
                        $pulang = $date->copy()->setTime(14, 32 + ($gIdx % 5));
                        $lat = round($baseLat + ($gIdx * 0.00005), 7);
                        $lng = round($baseLng + ($gIdx * 0.00004), 7);
                        $jarak = 12 + ($gIdx * 6);
                    }

                    AbsensiGuru::query()->withTrashed()->updateOrCreate(
                        ['guru_id' => $guru->id, 'tanggal' => $tgl],
                        [
                            'waktu_masuk' => $masuk,
                            'waktu_pulang' => $pulang,
                            'status' => $status,
                            'menit_terlambat' => $menitTelat,
                            'lat_masuk' => $lat,
                            'lng_masuk' => $lng,
                            'jarak_masuk_meter' => $jarak,
                            'lat_pulang' => $pulang ? $lat : null,
                            'lng_pulang' => $pulang ? $lng : null,
                            'jarak_pulang_meter' => $pulang ? $jarak : null,
                            'keterangan' => $status === 'hadir' ? null : "Data contoh: {$status}.",
                            'deleted_at' => null,
                        ],
                    );
                }

                // 2. Absensi Santri & Presensi Ibadah (terpisah)
                foreach ($santris as $sIdx => $santri) {
                    $waliGuru = $guruByKelas[$santri->kelas_id] ?? $fallbackGuru;
                    $roll = ($dayIdx * 13 + $sIdx * 5) % 25;

                    if ($roll === 0) {
                        $status = 'alfa';
                        $datang = null;
                        $pulang = null;
                        $menitTelat = 0;
                        $metode = 'manual';
                    } elseif ($roll === 1) {
                        $status = 'sakit';
                        $datang = null;
                        $pulang = null;
                        $menitTelat = 0;
                        $metode = 'manual';
                    } elseif ($roll === 2) {
                        $status = 'izin';
                        $datang = null;
                        $pulang = null;
                        $menitTelat = 0;
                        $metode = 'izin';
                    } elseif ($roll <= 5) {
                        $status = 'terlambat';
                        $menitTelat = 16 + (($sIdx + $dayIdx) % 15);
                        $datang = $date->copy()->setTime(7, 0)->addMinutes($menitTelat);
                        $pulang = $date->copy()->setTime(14, 30 + ($sIdx % 8));
                        $metode = 'qr';
                    } else {
                        $status = 'hadir';
                        $menitTelat = 0;
                        $datang = $date->copy()->setTime(6, 35 + ($sIdx % 20));
                        $pulang = $date->copy()->setTime(14, 30 + ($sIdx % 10));
                        $metode = 'qr';
                    }

                    AbsensiSantri::query()->withTrashed()->updateOrCreate(
                        ['santri_id' => $santri->id, 'tanggal' => $tgl],
                        [
                            'kelas_id' => $santri->kelas_id,
                            'waktu_datang' => $datang,
                            'waktu_pulang' => $pulang,
                            'status' => $status,
                            'menit_terlambat' => $menitTelat,
                            'metode_datang' => $datang ? $metode : 'manual',
                            'metode_pulang' => $pulang ? 'qr' : null,
                            'scanned_datang_by_guru_id' => $datang ? $waliGuru->id : null,
                            'scanned_pulang_by_guru_id' => $pulang ? $waliGuru->id : null,
                            'diinput_oleh_user_id' => $datang ? null : $waliGuru->user_id,
                            'keterangan' => in_array($status, ['sakit', 'izin', 'alfa'], true)
                                ? "Catatan dummy: {$status}."
                                : null,
                            'deleted_at' => null,
                        ],
                    );

                    // Presensi Sholat Dhuha (terpisah dari absensi datang/pulang)
                    $dhuhaHadir = ! in_array($status, ['alfa', 'sakit', 'izin'], true) && (($dayIdx + $sIdx) % 11 !== 0);
                    PresensiIbadah::query()->withTrashed()->updateOrCreate(
                        [
                            'santri_id' => $santri->id,
                            'jadwal_ibadah_id' => $dhuha->id,
                            'tanggal' => $tgl,
                        ],
                        [
                            'kelas_id' => $santri->kelas_id,
                            'jenis_kegiatan' => $dhuha->nama_kegiatan,
                            'guru_id' => $waliGuru->id,
                            'waktu_presensi' => $dhuhaHadir ? $date->copy()->setTime(7, 16 + ($sIdx % 15)) : null,
                            'status' => $dhuhaHadir ? 'hadir' : 'tidak_hadir',
                            'keterangan' => $dhuhaHadir ? null : 'Tidak mengikuti Sholat Dhuha (data dummy).',
                            'metode_presensi' => $dhuhaHadir ? 'qr' : 'manual',
                            'deleted_at' => null,
                        ],
                    );

                    // Presensi Sholat Dzuhur
                    $dzuhurHadir = ! in_array($status, ['alfa', 'sakit', 'izin'], true) && (($dayIdx + $sIdx) % 13 !== 0);
                    PresensiIbadah::query()->withTrashed()->updateOrCreate(
                        [
                            'santri_id' => $santri->id,
                            'jadwal_ibadah_id' => $dzuhur->id,
                            'tanggal' => $tgl,
                        ],
                        [
                            'kelas_id' => $santri->kelas_id,
                            'jenis_kegiatan' => $dzuhur->nama_kegiatan,
                            'guru_id' => $waliGuru->id,
                            'waktu_presensi' => $dzuhurHadir ? $date->copy()->setTime(12, 16 + ($sIdx % 18)) : null,
                            'status' => $dzuhurHadir ? 'hadir' : 'tidak_hadir',
                            'keterangan' => $dzuhurHadir ? null : 'Tidak mengikuti Sholat Dzuhur (data dummy).',
                            'metode_presensi' => $dzuhurHadir ? 'qr' : 'manual',
                            'deleted_at' => null,
                        ],
                    );
                }
            }

            // 3. Pengajuan Izin (4 guru, 4 santri) — idempotent check
            if (PengajuanIzin::query()->count() === 0) {
                $today = Carbon::today();
                $guruIzins = [
                    ['guru' => $gurus[0], 'jenis' => 'sakit', 'mulai' => $today->copy()->subDays(5), 'selesai' => $today->copy()->subDays(5), 'alasan' => 'Demam dan perlu istirahat sesuai anjuran dokter.', 'status' => 'disetujui', 'catatan' => 'Semoga lekas sembuh.'],
                    ['guru' => $gurus[2], 'jenis' => 'dinas_luar', 'mulai' => $today->copy()->subDays(3), 'selesai' => $today->copy()->subDays(2), 'alasan' => 'Mengikuti rapat koordinasi Kemenag tingkat kota.', 'status' => 'disetujui', 'catatan' => 'Disetujui untuk tugas resmi.'],
                    ['guru' => $gurus[3], 'jenis' => 'cuti', 'mulai' => $today->copy()->addDays(2), 'selesai' => $today->copy()->addDays(3), 'alasan' => 'Keperluan keluarga mendesak di luar kota.', 'status' => 'menunggu', 'catatan' => null],
                    ['guru' => $gurus[4], 'jenis' => 'cuti', 'mulai' => $today->copy()->subDays(10), 'selesai' => $today->copy()->subDays(9), 'alasan' => 'Pengajuan cuti mendadak bertepatan dengan ujian.', 'status' => 'ditolak', 'catatan' => 'Mohon dijadwalkan ulang setelah ujian selesai.'],
                ];

                foreach ($guruIzins as $row) {
                    PengajuanIzin::query()->create([
                        'pemohon_type' => 'guru',
                        'guru_id' => $row['guru']->id,
                        'santri_id' => null,
                        'jenis_izin' => $row['jenis'],
                        'tanggal_mulai' => $row['mulai']->toDateString(),
                        'tanggal_selesai' => $row['selesai']->toDateString(),
                        'alasan' => $row['alasan'],
                        'status' => $row['status'],
                        'diproses_oleh_user_id' => $row['status'] === 'menunggu' ? null : $kepsek?->id,
                        'diproses_at' => $row['status'] === 'menunggu' ? null : now()->subDays(1),
                        'catatan_keputusan' => $row['catatan'],
                    ]);
                }

                $santriIzins = [
                    ['santri' => $santris[0], 'jenis' => 'sakit', 'mulai' => $today->copy()->subDays(4), 'selesai' => $today->copy()->subDays(4), 'alasan' => 'Sakit perut dan dirawat di rumah.', 'status' => 'disetujui', 'catatan' => 'Surat keterangan orang tua diterima.'],
                    ['santri' => $santris[2], 'jenis' => 'izin_pulang', 'mulai' => $today->copy()->addDays(1), 'selesai' => $today->copy()->addDays(2), 'alasan' => 'Menghadiri acara keluarga.', 'status' => 'menunggu', 'catatan' => null],
                    ['santri' => $santris[10], 'jenis' => 'sakit', 'mulai' => $today->copy()->addDays(0), 'selesai' => $today->copy()->addDays(0), 'alasan' => 'Flu berat dan demam sejak pagi.', 'status' => 'menunggu', 'catatan' => null],
                    ['santri' => $santris[15], 'jenis' => 'izin_pulang', 'mulai' => $today->copy()->subDays(7), 'selesai' => $today->copy()->subDays(6), 'alasan' => 'Izin pulang tanpa konfirmasi wali.', 'status' => 'ditolak', 'catatan' => 'Wali santri belum mengonfirmasi.'],
                ];

                foreach ($santriIzins as $row) {
                    $waliGuru = $guruByKelas[$row['santri']->kelas_id] ?? $fallbackGuru;
                    PengajuanIzin::query()->create([
                        'pemohon_type' => 'santri',
                        'guru_id' => null,
                        'santri_id' => $row['santri']->id,
                        'jenis_izin' => $row['jenis'],
                        'tanggal_mulai' => $row['mulai']->toDateString(),
                        'tanggal_selesai' => $row['selesai']->toDateString(),
                        'alasan' => $row['alasan'],
                        'status' => $row['status'],
                        'diproses_oleh_user_id' => $row['status'] === 'menunggu' ? null : $waliGuru->user_id,
                        'diproses_at' => $row['status'] === 'menunggu' ? null : now()->subDays(1),
                        'catatan_keputusan' => $row['catatan'],
                    ]);
                }
            }

            // 4. Activity Logs sample
            if (ActivityLog::query()->count() === 0) {
                ActivityLog::record(
                    'seeder.initialized',
                    'Inisialisasi pengaturan sistem pondok pesantren oleh seeder Tahap 2.',
                    $setting,
                    null,
                    ['nama_pondok' => $setting?->nama_pondok, 'radius_meter' => $setting?->radius_meter],
                    $admin?->id,
                );
                ActivityLog::record(
                    'jadwal_ibadah.seeded',
                    'Menyiapkan jadwal ibadah Sholat Dhuha dan Sholat Dzuhur.',
                    $dhuha,
                    null,
                    ['kegiatan' => ['Sholat Dhuha', 'Sholat Dzuhur']],
                    $admin?->id,
                );
                ActivityLog::record(
                    'izin_guru.approved',
                    'Kepala sekolah menyetujui pengajuan izin sakit guru (data contoh).',
                    PengajuanIzin::query()->where('pemohon_type', 'guru')->where('status', 'disetujui')->first(),
                    ['status' => 'menunggu'],
                    ['status' => 'disetujui'],
                    $kepsek?->id,
                );
            }
        });
    }
}
