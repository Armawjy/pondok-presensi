# Sistem Informasi Presensi Pondok Pesantren

Aplikasi web full-stack **Sistem Informasi Presensi Pondok Pesantren** berbasis **Laravel 12 REST API + React TypeScript (Vite + Tailwind CSS v4) + MySQL 8.4 (Laragon)** dengan autentikasi terpadu **Laravel Sanctum**, **Spatie Laravel Permission**, **QR Code & Scanner Kamera**, **Validasi Radius GPS & Foto Selfie**, **Presensi Sholat Dhuha & Dzuhur terpisah**, **Pengajuan & Persetujuan Izin**, serta **Export Excel & PDF**.

> Status Proyek: **TAHAP 1–6 SELESAI** (seluruh modul inti, audit keamanan, RBAC, build produksi, dan pengujian otomatis PHPUnit lulus 100%).

## Teknologi Utama

- **Backend (`backend/`)**: Laravel 12.78 (PHP 8.3), RESTful API, Laravel Sanctum v4.5, Spatie Laravel Permission v8.6, MySQL 8.4, `barryvdh/laravel-dompdf` v3.1, `chillerlan/php-qrcode` v6.0, `maatwebsite/excel` v4.0.
- **Frontend (`frontend/`)**: React 19, TypeScript, Vite 8 (route-level code splitting), Tailwind CSS v4, React Router v7, Axios, Lucide React, Recharts, `qrcode.react`, `html5-qrcode`.

## Fitur per Role

1. **Admin (`/admin/dashboard`)**:
   - Dashboard statistik santri putra/putri, guru, kelas, kehadiran hari ini, Sholat Dhuha & Dzuhur, grafik 7 & 30 hari.
   - CRUD Master Data Santri (upload foto privat, auto-generate & regenerasi QR token), Guru (upload foto privat, multi-mapel), Kelas (wali kelas, penempatan santri sesuai gender), Mata Pelajaran, Jadwal Pelajaran, Tahun Ajaran & Semester.
   - Manajemen Jadwal Ibadah (`Sholat Dhuha` & `Sholat Dzuhur`, jam, hari, kelas wajib, toggle aktif/nonaktif, riwayat perubahan).
   - Cetak Kartu QR (satuan & massal PDF).
   - Persetujuan Izin Santri, Manajemen User (tautan profil guru/santri, reset password, aktif/nonaktif), Pengaturan Sistem (GPS pondok, radius meter, jam masuk/pulang, batas keterlambatan, hari aktif), dan endpoint Audit Log (`GET /api/v1/admin/activity-logs`).
   - Laporan terpisah (Absensi Guru, Absensi Santri, Sholat Dhuha, Sholat Dzuhur) + Export Excel & PDF.
2. **Kepala Sekolah (`/kepsek/dashboard`)**:
   - Dashboard Eksekutif (persentase kehadiran guru, santri, Dhuha, Dzuhur, filter semua/putra/putri, grafik tren, daftar guru terlambat, santri sering alfa, santri sering terlambat, santri tidak mengikuti ibadah).
   - Persetujuan Izin Guru (lampiran surat, setujui/tolak dengan catatan keputusan, sinkronisasi otomatis ke `absensi_gurus` saat disetujui).
   - Monitoring Laporan hanya baca + Export Excel & PDF (tidak dapat mengubah catatan kehadiran).
3. **Guru / Ustadz (`/guru/dashboard`)**:
   - Dashboard jadwal mengajar hari ini, jadwal ibadah hari ini, riwayat absensi pribadi, pengajuan izin, kelas binaan.
   - Absen Masuk & Pulang dengan **Browser Geolocation API** (validasi jarak Haversine di backend) + **kamera selfie MediaDevices API** (disimpan privat).
   - Scan QR Code Santri (`html5-qrcode`, mode datang/pulang, anti-duplikat) & Input Absensi Manual (`sakit`/`izin`/`alfa`/`izin_pulang`) khusus kelas binaan/ajar.
   - Presensi **Sholat Dhuha & Sholat Dzuhur** terpisah (scan QR & manual + persentase kelas).
   - Pengajuan Izin Guru & Persetujuan Izin Santri kelas binaan/ajar.
4. **Santri (`/santri/dashboard`)**:
   - Dashboard status hari ini, ringkasan bulanan, status Sholat Dhuha & Dzuhur hari ini.
   - Jadwal Pelajaran, Riwayat Kehadiran Bulanan, Jadwal & Riwayat Ibadah, **Kartu QR Digital**, dan Pengajuan Izin (`sakit` / `izin_pulang` + upload bukti).

## Keamanan yang Diimplementasikan

- Autentikasi stateful SPA **Laravel Sanctum** (cookie HttpOnly + CSRF) & Bearer token API.
- Otorisasi backend **Spatie Permission** + middleware `role`, `permission`, `active` (token langsung dicabut jika akun dinonaktifkan).
- Validasi server-side untuk waktu absensi, keterlambatan, jarak GPS Haversine, status pengajuan izin (anti-spoofing), serta pembatasan akses file privat (foto santri, foto guru, selfie absensi, lampiran izin).
- Rate limiting: `login` (5/menit), `api` (60/menit), `exports` (20/menit).
- Security headers global: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), geolocation=(self), microphone=()`.
- Proteksi SQL Injection melalui Eloquent & Query Builder berparameter.
- Audit log otomatis pada setiap mutasi penting (`activity_logs`).

## Menjalankan Aplikasi di Windows 11 + Laragon

1. Aktifkan **MySQL** dari Laragon (port `3306`, pastikan database `pondok_presensi` & `pondok_presensi_test` tersedia).
2. **Terminal 1 — Backend Laravel 12**:
   ```powershell
   cd D:\laragon\www\pondok-presensi\backend
   composer install
   php artisan migrate:fresh --seed
   php artisan serve
   ```
   Berjalan di `http://127.0.0.1:8000` (health check: `/api/health`).
3. **Terminal 2 — Frontend React + TypeScript**:
   ```powershell
   cd D:\laragon\www\pondok-presensi\frontend
   npm install
   npm run dev
   ```
   Akses aplikasi melalui browser di **`http://localhost:5173`** (Vite mem-proxy `/api` & `/sanctum` ke backend sehingga komunikasi *same-origin*).

## Akun Default Seeder (Password: `password123`)

| Role | Username | Email | Dashboard |
|------|----------|-------|-----------|
| Admin | `admin` | `admin@pondok.test` | `/admin/dashboard` |
| Kepala Sekolah | `kepsek` | `kepsek@pondok.test` | `/kepsek/dashboard` |
| Guru / Ustadz | `guru` | `guru@pondok.test` | `/guru/dashboard` |
| Santri | `santri` | `santri@pondok.test` | `/santri/dashboard` |

*(Akun tambahan: `guru2`–`guru6@pondok.test` dan `santri2`–`santri20@pondok.test`, password sama.)*

## Perintah Pengujian

```powershell
# Backend (MySQL pondok_presensi_test)
cd D:\laragon\www\pondok-presensi\backend
php artisan test

# Frontend (Lint, Type-check & Production Build)
cd D:\laragon\www\pondok-presensi\frontend
npm run lint
npx tsc --noEmit
npm run build
```

## Catatan Pengujian GPS & Kamera
Browser memerlukan *secure context* (`http://localhost:5173` atau HTTPS) untuk akses GPS dan kamera. Untuk pengujian melalui HP pada jaringan LAN, gunakan HTTPS lokal tepercaya.
