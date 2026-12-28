<?php

namespace Database\Seeders;

use App\Models\Guru;
use App\Models\Jadwal;
use App\Models\JadwalIbadah;
use App\Models\JadwalIbadahHistory;
use App\Models\Kelas;
use App\Models\MataPelajaran;
use App\Models\QrToken;
use App\Models\Santri;
use App\Models\Semester;
use App\Models\TahunAjaran;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class AcademicMasterSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            $adminUser = User::query()->where('email', 'admin@pondok.test')->first();

            // 1. Tahun Ajaran & Semester
            TahunAjaran::query()->withTrashed()->updateOrCreate(
                ['nama' => '2025/2026'],
                [
                    'tanggal_mulai' => '2025-07-14',
                    'tanggal_selesai' => '2026-06-20',
                    'is_active' => false,
                    'deleted_at' => null,
                ],
            );

            $taAktif = TahunAjaran::query()->withTrashed()->updateOrCreate(
                ['nama' => '2026/2027'],
                [
                    'tanggal_mulai' => '2026-07-13',
                    'tanggal_selesai' => '2027-06-19',
                    'is_active' => true,
                    'deleted_at' => null,
                ],
            );

            $semesterAktif = Semester::query()->withTrashed()->updateOrCreate(
                ['tahun_ajaran_id' => $taAktif->id, 'nama' => 'ganjil'],
                [
                    'tanggal_mulai' => '2026-07-13',
                    'tanggal_selesai' => '2026-12-31',
                    'is_active' => true,
                    'deleted_at' => null,
                ],
            );

            Semester::query()->withTrashed()->updateOrCreate(
                ['tahun_ajaran_id' => $taAktif->id, 'nama' => 'genap'],
                [
                    'tanggal_mulai' => '2027-01-04',
                    'tanggal_selesai' => '2027-06-19',
                    'is_active' => false,
                    'deleted_at' => null,
                ],
            );

            // 2. Mata Pelajaran (8)
            $mapelData = [
                ['kode' => 'THZ', 'nama' => "Tahfidz Al-Qur'an", 'deskripsi' => "Hafalan dan muraja'ah Al-Qur'an harian."],
                ['kode' => 'FQH', 'nama' => 'Fiqih', 'deskripsi' => 'Ilmu hukum Islam ibadah dan muamalah.'],
                ['kode' => 'AQA', 'nama' => 'Aqidah Akhlak', 'deskripsi' => 'Penguatan tauhid dan pembinaan adab santri.'],
                ['kode' => 'BAR', 'nama' => 'Bahasa Arab', 'deskripsi' => 'Nahwu, sharaf, dan muhadatsah dasar.'],
                ['kode' => 'HDT', 'nama' => 'Hadits', 'deskripsi' => 'Kajian hadits pilihan dan sanad dasar.'],
                ['kode' => 'MTK', 'nama' => 'Matematika', 'deskripsi' => 'Matematika dasar tingkat MTs/SMP.'],
                ['kode' => 'BIN', 'nama' => 'Bahasa Indonesia', 'deskripsi' => 'Membaca, menulis, dan kebahasaan Indonesia.'],
                ['kode' => 'BIG', 'nama' => 'Bahasa Inggris', 'deskripsi' => 'Komunikasi dan tata bahasa Inggris dasar.'],
            ];

            $mapels = [];
            foreach ($mapelData as $item) {
                $mapels[$item['kode']] = MataPelajaran::query()->withTrashed()->updateOrCreate(
                    ['kode' => $item['kode']],
                    [
                        'nama' => $item['nama'],
                        'deskripsi' => $item['deskripsi'],
                        'is_active' => true,
                        'deleted_at' => null,
                    ],
                );
            }

            // 3. Guru (6: 4 putra, 2 putri)
            $defaultGuruUser = User::query()->where('email', 'guru@pondok.test')->firstOrFail();

            $guruRows = [
                [
                    'email' => 'guru@pondok.test',
                    'username' => 'guru',
                    'nip' => '198801012015011001',
                    'nama' => 'Ustadz Muhammad Ridwan',
                    'jenis_kelamin' => 'putra',
                    'spesialisasi_mapel' => "Tahfidz Al-Qur'an & Fiqih",
                    'no_hp' => '081234560101',
                    'status_kepegawaian' => 'tetap',
                    'mapels' => ['THZ', 'FQH'],
                    'existing_user' => $defaultGuruUser,
                ],
                [
                    'email' => 'guru2@pondok.test',
                    'username' => 'guru2',
                    'nip' => '199002142017011002',
                    'nama' => 'Ustadz Ahmad Syafi’i',
                    'jenis_kelamin' => 'putra',
                    'spesialisasi_mapel' => 'Bahasa Arab & Hadits',
                    'no_hp' => '081234560102',
                    'status_kepegawaian' => 'tetap',
                    'mapels' => ['BAR', 'HDT'],
                ],
                [
                    'email' => 'guru3@pondok.test',
                    'username' => 'guru3',
                    'nip' => '199205102019011003',
                    'nama' => 'Ustadz Hasan Al-Banna',
                    'jenis_kelamin' => 'putra',
                    'spesialisasi_mapel' => 'Aqidah Akhlak',
                    'no_hp' => '081234560103',
                    'status_kepegawaian' => 'tetap',
                    'mapels' => ['AQA', 'HDT'],
                ],
                [
                    'email' => 'guru4@pondok.test',
                    'username' => 'guru4',
                    'nip' => '199508222021011004',
                    'nama' => 'Ustadz Salman Al-Farisi',
                    'jenis_kelamin' => 'putra',
                    'spesialisasi_mapel' => 'Matematika',
                    'no_hp' => '081234560104',
                    'status_kepegawaian' => 'kontrak',
                    'mapels' => ['MTK'],
                ],
                [
                    'email' => 'guru5@pondok.test',
                    'username' => 'guru5',
                    'nip' => '199104032018012005',
                    'nama' => 'Ustadzah Fatimah Az-Zahra',
                    'jenis_kelamin' => 'putri',
                    'spesialisasi_mapel' => 'Bahasa Indonesia & Fiqih',
                    'no_hp' => '081234560105',
                    'status_kepegawaian' => 'tetap',
                    'mapels' => ['BIN', 'FQH'],
                ],
                [
                    'email' => 'guru6@pondok.test',
                    'username' => 'guru6',
                    'nip' => '199611192022012006',
                    'nama' => 'Ustadzah Aisyah Rahmawati',
                    'jenis_kelamin' => 'putri',
                    'spesialisasi_mapel' => "Bahasa Inggris & Tahfidz Al-Qur'an",
                    'no_hp' => '081234560106',
                    'status_kepegawaian' => 'honorer',
                    'mapels' => ['BIG', 'THZ'],
                ],
            ];

            $gurus = [];
            foreach ($guruRows as $row) {
                $user = $row['existing_user'] ?? User::query()->withTrashed()->updateOrCreate(
                    ['email' => $row['email']],
                    [
                        'name' => $row['nama'],
                        'username' => $row['username'],
                        'password' => Hash::make('password123'),
                        'is_active' => true,
                        'email_verified_at' => now(),
                        'deleted_at' => null,
                    ],
                );
                $user->syncRoles(['guru']);

                $guru = Guru::query()->withTrashed()->updateOrCreate(
                    ['nip' => $row['nip']],
                    [
                        'user_id' => $user->id,
                        'nama' => $row['nama'],
                        'jenis_kelamin' => $row['jenis_kelamin'],
                        'spesialisasi_mapel' => $row['spesialisasi_mapel'],
                        'no_hp' => $row['no_hp'],
                        'status_kepegawaian' => $row['status_kepegawaian'],
                        'is_active' => true,
                        'deleted_at' => null,
                    ],
                );

                $mapelIds = collect($row['mapels'])->map(fn (string $code) => $mapels[$code]->id)->all();
                $guru->mataPelajarans()->sync($mapelIds);
                $gurus[] = $guru;
            }

            // 4. Kelas (4: 2 putra, 2 putri)
            $kelasRows = [
                ['kode' => '7A-PA', 'nama' => 'VII-A Putra', 'tingkat' => 'VII', 'kelompok_gender' => 'putra', 'wali_kelas_id' => $gurus[0]->id],
                ['kode' => '8A-PA', 'nama' => 'VIII-A Putra', 'tingkat' => 'VIII', 'kelompok_gender' => 'putra', 'wali_kelas_id' => $gurus[1]->id],
                ['kode' => '7A-PI', 'nama' => 'VII-A Putri', 'tingkat' => 'VII', 'kelompok_gender' => 'putri', 'wali_kelas_id' => $gurus[4]->id],
                ['kode' => '8A-PI', 'nama' => 'VIII-A Putri', 'tingkat' => 'VIII', 'kelompok_gender' => 'putri', 'wali_kelas_id' => $gurus[5]->id],
            ];

            $kelasList = [];
            foreach ($kelasRows as $row) {
                $kelasList[$row['kode']] = Kelas::query()->withTrashed()->updateOrCreate(
                    ['kode' => $row['kode']],
                    [
                        'nama' => $row['nama'],
                        'tingkat' => $row['tingkat'],
                        'kelompok_gender' => $row['kelompok_gender'],
                        'wali_kelas_id' => $row['wali_kelas_id'],
                        'tahun_ajaran_id' => $taAktif->id,
                        'is_active' => true,
                        'deleted_at' => null,
                    ],
                );
            }

            // 5. Santri (20: 10 putra, 10 putri) + QR Token aktif
            $defaultSantriUser = User::query()->where('email', 'santri@pondok.test')->firstOrFail();

            $santriNames = [
                ['nama' => 'Abdullah Faqih', 'gender' => 'putra', 'kelas' => '7A-PA', 'existing_user' => $defaultSantriUser],
                ['nama' => 'Zaidan Al-Hakim', 'gender' => 'putra', 'kelas' => '7A-PA'],
                ['nama' => 'Farhan Maulana', 'gender' => 'putra', 'kelas' => '7A-PA'],
                ['nama' => 'Rayhan Pratama', 'gender' => 'putra', 'kelas' => '7A-PA'],
                ['nama' => 'Fadil Rahmatullah', 'gender' => 'putra', 'kelas' => '7A-PA'],
                ['nama' => 'Bilal Ramadhan', 'gender' => 'putra', 'kelas' => '8A-PA'],
                ['nama' => 'Umar Mukhtar', 'gender' => 'putra', 'kelas' => '8A-PA'],
                ['nama' => 'Ibrahim Khalil', 'gender' => 'putra', 'kelas' => '8A-PA'],
                ['nama' => 'Naufal Azizi', 'gender' => 'putra', 'kelas' => '8A-PA'],
                ['nama' => 'Hafizh Akbar', 'gender' => 'putra', 'kelas' => '8A-PA'],
                ['nama' => 'Maryam Salsabila', 'gender' => 'putri', 'kelas' => '7A-PI'],
                ['nama' => 'Khadijah Nuraini', 'gender' => 'putri', 'kelas' => '7A-PI'],
                ['nama' => 'Alya Safitri', 'gender' => 'putri', 'kelas' => '7A-PI'],
                ['nama' => 'Nadia Humaira', 'gender' => 'putri', 'kelas' => '7A-PI'],
                ['nama' => 'Zahra Maulida', 'gender' => 'putri', 'kelas' => '7A-PI'],
                ['nama' => 'Shafa Azzahra', 'gender' => 'putri', 'kelas' => '8A-PI'],
                ['nama' => 'Rania Khairunnisa', 'gender' => 'putri', 'kelas' => '8A-PI'],
                ['nama' => 'Salma Kamila', 'gender' => 'putri', 'kelas' => '8A-PI'],
                ['nama' => 'Syifa Nabila', 'gender' => 'putri', 'kelas' => '8A-PI'],
                ['nama' => 'Hana Fadilah', 'gender' => 'putri', 'kelas' => '8A-PI'],
            ];

            foreach ($santriNames as $index => $row) {
                $num = $index + 1;
                $email = $num === 1 ? 'santri@pondok.test' : "santri{$num}@pondok.test";
                $username = $num === 1 ? 'santri' : "santri{$num}";
                $nis = sprintf('2026%04d', $num);

                $user = $row['existing_user'] ?? User::query()->withTrashed()->updateOrCreate(
                    ['email' => $email],
                    [
                        'name' => $row['nama'],
                        'username' => $username,
                        'password' => Hash::make('password123'),
                        'is_active' => true,
                        'email_verified_at' => now(),
                        'deleted_at' => null,
                    ],
                );
                $user->syncRoles(['santri']);

                $santri = Santri::query()->withTrashed()->updateOrCreate(
                    ['nis' => $nis],
                    [
                        'user_id' => $user->id,
                        'kelas_id' => $kelasList[$row['kelas']]->id,
                        'nama_lengkap' => $row['nama'],
                        'jenis_kelamin' => $row['gender'],
                        'no_hp_wali' => sprintf('08135566%04d', $num),
                        'status_aktif' => true,
                        'deleted_at' => null,
                    ],
                );

                if (! $santri->qrTokens()->where('is_active', true)->exists()) {
                    QrToken::query()->create([
                        'santri_id' => $santri->id,
                        'token' => QrToken::generateSecureToken(),
                        'is_active' => true,
                        'generated_by' => $adminUser?->id,
                        'generated_at' => now(),
                    ]);
                }
            }

            // 6. Jadwal Pelajaran (24 baris: 6 hari x 4 kelas)
            $daySlots = [
                'senin' => ['THZ', 0],
                'selasa' => ['FQH', 0],
                'rabu' => ['BAR', 1],
                'kamis' => ['AQA', 2],
                'jumat' => ['HDT', 1],
                'sabtu' => ['MTK', 3],
            ];
            $slotPutri = [
                'senin' => ['THZ', 5],
                'selasa' => ['BIN', 4],
                'rabu' => ['BIG', 5],
                'kamis' => ['FQH', 4],
                'jumat' => ['AQA', 2],
                'sabtu' => ['MTK', 3],
            ];

            foreach ($kelasList as $kode => $kelas) {
                $pattern = $kelas->kelompok_gender === 'putra' ? $daySlots : $slotPutri;
                $jamMulai = $kelas->tingkat === 'VII' ? '08:00:00' : '09:30:00';
                $jamSelesai = $kelas->tingkat === 'VII' ? '09:20:00' : '10:50:00';

                foreach ($pattern as $hari => [$mapelKode, $guruIdx]) {
                    Jadwal::query()->withTrashed()->updateOrCreate(
                        [
                            'kelas_id' => $kelas->id,
                            'hari' => $hari,
                            'jam_mulai' => $jamMulai,
                            'tahun_ajaran_id' => $taAktif->id,
                            'semester_id' => $semesterAktif->id,
                        ],
                        [
                            'mata_pelajaran_id' => $mapels[$mapelKode]->id,
                            'guru_id' => $gurus[$guruIdx]->id,
                            'jam_selesai' => $jamSelesai,
                            'is_active' => true,
                            'deleted_at' => null,
                        ],
                    );
                }
            }

            // 7. Jadwal Ibadah (Sholat Dhuha & Sholat Dzuhur)
            $kelasIds = collect($kelasList)->pluck('id')->all();
            $ibadahRows = [
                [
                    'nama_kegiatan' => 'Sholat Dhuha',
                    'hari' => ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'],
                    'jam_mulai' => '07:15:00',
                    'jam_selesai' => '07:45:00',
                    'keterangan' => 'Pelaksanaan Sholat Dhuha berjamaah di musholla pondok.',
                ],
                [
                    'nama_kegiatan' => 'Sholat Dzuhur',
                    'hari' => ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'],
                    'jam_mulai' => '12:15:00',
                    'jam_selesai' => '12:50:00',
                    'keterangan' => 'Pelaksanaan Sholat Dzuhur berjamaah sebelum jam istirahat siang.',
                ],
            ];

            foreach ($ibadahRows as $row) {
                $jadwalIbadah = JadwalIbadah::query()->withTrashed()->updateOrCreate(
                    ['nama_kegiatan' => $row['nama_kegiatan']],
                    [
                        'hari' => $row['hari'],
                        'jam_mulai' => $row['jam_mulai'],
                        'jam_selesai' => $row['jam_selesai'],
                        'status_aktif' => true,
                        'keterangan' => $row['keterangan'],
                        'created_by' => $adminUser?->id,
                        'updated_by' => $adminUser?->id,
                        'deleted_at' => null,
                    ],
                );

                $jadwalIbadah->kelas()->sync($kelasIds);

                if (! $jadwalIbadah->histories()->exists()) {
                    JadwalIbadahHistory::query()->create([
                        'jadwal_ibadah_id' => $jadwalIbadah->id,
                        'changed_by' => $adminUser?->id,
                        'aksi' => 'created',
                        'old_values' => null,
                        'new_values' => [
                            'nama_kegiatan' => $row['nama_kegiatan'],
                            'hari' => $row['hari'],
                            'jam_mulai' => $row['jam_mulai'],
                            'jam_selesai' => $row['jam_selesai'],
                            'status_aktif' => true,
                        ],
                        'catatan' => 'Inisialisasi jadwal ibadah awal oleh seeder.',
                        'created_at' => now(),
                    ]);
                }
            }
        });
    }
}
