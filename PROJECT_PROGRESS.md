# Project Progress — Sistem Informasi Presensi Pondok Pesantren

## Pemeriksaan Lingkungan Awal (2026-12-27)

- **OS**: Windows 11
- **Laragon**: `D:\laragon` (`DocumentRoot=D:\laragon\www`)
- **PHP**: `8.3.30` (`D:\laragon\bin\php\php-8.3.30-Win32-vs16-x64\php.exe`) — ekstensi lengkap (`pdo_mysql`, `mysqli`, `mbstring`, `openssl`, `zip`, `gd`, `intl`, `curl`, `fileinfo`, `exif`, `bcmath`, `xml`)
- **Composer**: `2.9.4`
- **Node.js**: `v25.2.0` (`C:\Program Files\nodejs\node.exe`)
- **npm**: `11.6.2`
- **MySQL**: `8.4.3` (`D:\laragon\bin\mysql\mysql-8.4.3-winx64\bin\mysql.exe`, port `3306`, datadir `D:/laragon/data/mysql-8.4`, layanan MySQL aktif dari Laragon)
- **Struktur awal**: Folder `backend/` dan `frontend/` sudah ada dan masih kosong sebelum instalasi.

---

## Tahap 1 — Fondasi, Autentikasi, Role & Permission

Status: **Selesai** (menunggu konfirmasi untuk lanjut ke Tahap 2)

### 1. Database MySQL
- Membuat database `pondok_presensi` (`utf8mb4_unicode_ci`).
- Membuat database `pondok_presensi_test` (`utf8mb4_unicode_ci`) untuk pengujian otomatis PHPUnit.

### 2. Backend (`backend/`)
- Instalasi **Laravel Framework 12.78.0** (tidak mengganti ke Laravel 13).
- Instalasi **Laravel Sanctum v4.5.0** & **Spatie Laravel Permission v8.6.7**.
- Penyesuaian `"optimize-autoloader": false` pada `backend/composer.json` karena pemindaian classmap di Windows sempat menghambat `composer create-project`.
- Konfigurasi `.env` & `.env.example` ke MySQL `pondok_presensi`, timezone `Asia/Makassar`, locale `id`, `SANCTUM_STATEFUL_DOMAINS`, `FRONTEND_URL`.
- Konfigurasi `config/app.php` (timezone dinamis via `APP_TIMEZONE`), `config/cors.php` (`supports_credentials: true`), `phpunit.xml` (MySQL `pondok_presensi_test`).
- Konfigurasi `bootstrap/app.php`: `statefulApi()`, alias middleware `role`, `permission`, `role_or_permission`, `active`, serta format JSON konsisten untuk error API (`401`, `403`, `422`, `429`, `404`).
- Modifikasi migrasi `users` (`username`, `is_active`, `last_login_at`, `softDeletes`).
- Update model `App\Models\User` (`HasApiTokens`, `HasRoles`, `SoftDeletes`, `primaryRole()`, `dashboardPath()`).
- Middleware `App\Http\Middleware\EnsureUserIsActive` untuk menolak akun nonaktif.
- Rate limiter `login` (5 percobaan/menit per identifier + IP) dan `api` (60/menit) di `AppServiceProvider`.
- Seeder `RolePermissionSeeder` (4 role: `admin`, `kepsek`, `guru`, `santri`; 40 permission; `kepsek` read-only pada laporan & absensi).
- Seeder `UserSeeder` (4 akun default dengan password `password123`).
- Controller & Resource API: `HealthController`, `AuthController`, `DashboardController`, `LoginRequest`, `UserResource`.
- Route API di `routes/api.php`: `/api/health`, `/api/v1/auth/login`, `/api/v1/auth/logout`, `/api/v1/auth/me`, `/api/v1/{admin|kepsek|guru|santri}/dashboard`.
- Feature test `tests/Feature/AuthAndRoleTest.php`.

### 3. Frontend (`frontend/`)
- Scaffold **Vite 8.4.5** + **React 19.3.1** + **TypeScript 7.1.2**.
- Instalasi `react-router-dom`, `axios`, `lucide-react`, `recharts`, `tailwindcss` v4, `@tailwindcss/vite`.
- Konfigurasi `.env`, `.env.example`, `vite.config.ts` (proxy `/api` & `/sanctum` ke `http://127.0.0.1:8000` agar same-origin di `http://localhost:5173`).
- Design system hijau tua & putih (`src/index.css`).
- Layer service & state: `src/services/api.ts`, `authService.ts`, `dashboardService.ts`, `src/contexts/AuthContext.tsx`, `ToastContext.tsx`, `src/hooks/useAuth.ts`, `useToast.ts`.
- Proteksi route: `ProtectedRoute.tsx`, `GuestRoute.tsx`, `AppRouter.tsx`.
- Layout & Halaman: `DashboardLayout.tsx`, `LoginPage.tsx`, `UnauthorizedPage.tsx`, `AdminDashboardPage.tsx`, `RoleAccountDashboardView.tsx`, `KepsekDashboardPage.tsx`, `GuruDashboardPage.tsx`, `SantriDashboardPage.tsx`.

### 4. Hasil Pengujian Tahap 1
- Migrasi & seeder MySQL `pondok_presensi`: **Berhasil** (15 tabel; `users`: 4, `roles`: 4, `permissions`: 40, `model_has_roles`: 4, `role_has_permissions`: 71).
- PHPUnit (`php artisan test` pada MySQL `pondok_presensi_test`): **11 passed, 0 failed (117 assertions)**.
- Frontend TypeScript (`npx tsc --noEmit`): **Exit 0**.
- Frontend Build (`npm run build`): **Exit 0** (`dist/` terbangun dalam 1.05s).
- Live end-to-end Sanctum SPA proxy verification (`http://localhost:5173` → `http://127.0.0.1:8000`): **Berhasil** untuk seluruh 4 role (`admin`, `kepsek`, `guru`, `santri`) — `/api/health` (`200`, `database: connected`), `/sanctum/csrf-cookie` (`204`), login + redirect sesuai role, `/api/v1/auth/me` (`200`), akses dashboard sendiri (`200`), proteksi lintas role (`403`), logout + `/api/v1/auth/me` pasca logout (`401`), dan password salah (`422`).
- Pengujian visual via browser subagent Google Chrome belum dijalankan karena remote debugging Chrome (`DevToolsActivePort`) belum aktif di mesin lokal.

---

## Tahap 2 — Desain Database, Migration, Model & Relasi, Seeder, dan Data Dummy

Status: **Selesai** (menunggu konfirmasi untuk lanjut ke Tahap 3)

### 1. Migration Domain MySQL (15 File / 18 Tabel Baru, Tanpa Asrama)
- `2026_12_27_140001_create_tahun_ajarans_table.php` (`tahun_ajarans`)
- `2026_12_27_140002_create_semesters_table.php` (`semesters`, unique `tahun_ajaran_id, nama`)
- `2026_12_27_140003_create_pengaturan_sistem_table.php` (`pengaturan_sistem`)
- `2026_12_27_140004_create_gurus_table.php` (`gurus`)
- `2026_12_27_140005_create_kelas_table.php` (`kelas`)
- `2026_12_27_140006_create_santris_table.php` (`santris`)
- `2026_12_27_140007_create_mata_pelajarans_table.php` (`mata_pelajarans`, `guru_mata_pelajaran`)
- `2026_12_27_140008_create_jadwals_table.php` (`jadwals`)
- `2026_12_27_140009_create_jadwal_ibadah_table.php` (`jadwal_ibadah`, `jadwal_ibadah_kelas`, `jadwal_ibadah_histories`)
- `2026_12_27_140010_create_qr_tokens_table.php` (`qr_tokens`)
- `2026_12_27_140011_create_absensi_santris_table.php` (`absensi_santris`, unique `santri_id, tanggal`)
- `2026_12_27_140012_create_absensi_gurus_table.php` (`absensi_gurus`, unique `guru_id, tanggal`)
- `2026_12_27_140013_create_presensi_ibadah_table.php` (`presensi_ibadah`, unique `santri_id, jadwal_ibadah_id, tanggal` & `santri_id, jenis_kegiatan, tanggal`)
- `2026_12_27_140014_create_pengajuan_izins_table.php` (`pengajuan_izins`)
- `2026_12_27_140015_create_activity_logs_table.php` (`activity_logs`)
- Dipastikan **tidak ada** tabel atau kolom asrama (`asramas`, `asrama`, `santris.asrama_id`).

### 2. Model Eloquent & Relasi (`backend/app/Models/`)
- Update `User.php`: `guru()`, `santri()`, `activityLogs()`.
- Model baru: `TahunAjaran`, `Semester`, `PengaturanSistem` (`current()`), `Guru` (`assignedKelasIds()`), `Kelas`, `Santri` (`activeQrToken()`), `MataPelajaran`, `Jadwal`, `JadwalIbadah`, `JadwalIbadahHistory`, `QrToken` (`generateSecureToken()`), `AbsensiSantri`, `AbsensiGuru`, `PresensiIbadah`, `PengajuanIzin`, `ActivityLog` (`record()`).

### 3. Seeder & Data Dummy (`backend/database/seeders/`)
- `PengaturanSistemSeeder` — Pondok Pesantren Al-Ikhlas Nusantara, GPS Makassar, radius `150m`, `07:00–14:30`, toleransi `15` menit.
- `AcademicMasterSeeder` — 2 tahun ajaran, 2 semester, 8 mata pelajaran, 6 guru, 4 kelas (2 putra, 2 putri), 20 santri (10 putra, 10 putri), 20 QR token aktif, 24 jadwal pelajaran, 2 jadwal ibadah (`Sholat Dhuha` & `Sholat Dzuhur`) beserta relasi kelas dan riwayat.
- `DummyAttendanceSeeder` — 14 hari aktif terakhir: `absensi_santris` (280), `absensi_gurus` (84), `presensi_ibadah` terpisah (560), `pengajuan_izins` (8), `activity_logs` (3).
- Akun default Tahap 1 tetap terjaga (`admin@pondok.test`, `kepsek@pondok.test`, `guru@pondok.test`, `santri@pondok.test` / `password123`).

### 4. Hasil Pengujian Tahap 2
- `php artisan migrate:fresh --seed --force` (MySQL `pondok_presensi`): **Berhasil** (seluruh 20 migrasi & 5 seeder).
- Row counts MySQL terverifikasi: `users` 28, `roles` 4, `permissions` 40, `tahun_ajarans` 2, `semesters` 2, `pengaturan_sistem` 1, `gurus` 6, `kelas` 4, `santris` 20, `mata_pelajarans` 8, `guru_mata_pelajaran` 11, `jadwals` 24, `jadwal_ibadah` 2, `jadwal_ibadah_kelas` 8, `jadwal_ibadah_histories` 2, `qr_tokens` 20, `absensi_santris` 280, `absensi_gurus` 84, `presensi_ibadah` 560, `pengajuan_izins` 8, `activity_logs` 3.
- PHPUnit (`php artisan test` pada MySQL `pondok_presensi_test`): **18 passed, 0 failed (178 assertions)**.

---

## Tahap 3 — Dashboard Lengkap 4 Role, Master Data & CRUD Full-Stack

Status: **Selesai** (menunggu konfirmasi untuk lanjut ke Tahap 4)

### 1. Backend API (`backend/`)
- Helper `App\Support\IndonesianDay`.
- Upgrade `DashboardController`:
  - `GET /api/v1/admin/dashboard?days=7|30` (santri putra/putri, guru, kelas, hadir/terlambat/izin/sakit/alfa hari ini, Sholat Dhuha & Dzuhur hari ini, chart 7/30 hari).
  - `GET /api/v1/kepsek/dashboard?gender=semua|putra|putri&days=14` (persentase guru/santri/Dhuha/Dzuhur, grafik tren, daftar guru terlambat, santri sering alfa, santri sering terlambat, santri tidak mengikuti ibadah).
  - `GET /api/v1/guru/dashboard` (profil guru, kelas binaan, jadwal mengajar hari ini, jadwal ibadah hari ini, riwayat absensi pribadi, pengajuan izin).
  - `GET /api/v1/santri/dashboard` (profil santri, status hari ini, ringkasan bulan ini, status Dhuha/Dzuhur hari ini, jadwal ibadah aktif).
- Portal Santri (`SantriPortalController`): `GET /santri/jadwal`, `GET /santri/riwayat-kehadiran`, `GET /santri/ibadah`.
- Media terproteksi (`MediaController`): `GET /media/santris/{santri}/photo`, `GET /media/gurus/{guru}/photo`.
- Admin Master Data & CRUD (`app/Http/Controllers/Api/V1/Admin/`):
  - `LookupController`, `SantriController` (+ auto QR & regenerasi QR + validasi gender kelas), `GuruController` (+ sync mapel), `KelasController` (+ assign santris + validasi gender), `MataPelajaranController`, `TahunAjaranController` (+ aktivasi tahun ajaran & semester), `JadwalController`, `JadwalIbadahController` (+ toggle aktif/nonaktif + `jadwal_ibadah_histories`), `PengaturanSistemController`, `UserManagementController` (+ tautan guru/santri, reset password, larangan nonaktifkan/hapus diri sendiri).
- Semua mutasi mencatat `ActivityLog` dan memakai transaksi database untuk proses multi-tabel.

### 2. Frontend (`frontend/`)
- Types & services: `src/types/domain.ts`, `dashboardService.ts`, `adminService.ts`, `santriService.ts`.
- Komponen UI reusable (`src/components/ui/`): `StatCard`, `Modal`, `ConfirmDialog`, `Pagination`, `EmptyState`, `StatusBadge`.
- Sidebar dinamis per role di `DashboardLayout.tsx` (seluruh tautan berfungsi).
- Dashboard 4 role berbasis API riil + **Recharts**: `AdminDashboardPage` (7/30 hari), `KepsekDashboardPage` (filter semua/putra/putri + 4 tabel monitoring), `GuruDashboardPage`, `SantriDashboardPage`.
- Halaman Portal Santri: `SantriJadwalPage`, `SantriRiwayatPage`, `SantriIbadahPage`.
- Halaman CRUD Admin: `SantriManagementPage`, `GuruManagementPage`, `KelasManagementPage`, `AkademikManagementPage`, `JadwalIbadahPage`, `UserManagementPage`, `PengaturanSistemPage`.
- Dihapus: komponen lama Tahap 1 `RoleAccountDashboardView.tsx`.

### 3. Hasil Pengujian Tahap 3
- PHPUnit (`php artisan test` pada MySQL `pondok_presensi_test`): **24 passed, 0 failed (307 assertions)**.
- Frontend TypeScript & Build: `npx tsc --noEmit` (`exit 0`), `npm run build` (`exit 0`, 995ms, 2945 modul).
- Live proxy verification (`http://localhost:5173` → Laravel `127.0.0.1:8000`):
  - Admin: `putra=10, putri=10, guru=6, kelas=4, chartPts=30, santriTotal=20, ibadahCount=2`.
  - Kepsek: `santriPct=88.3%, guruPct=94.4%, adminSantrisStatus=403`.
  - Guru: `linked=True, kelasBinaan=2, jadwalMingguan=4, riwayat=7`.
  - Santri: `linked=True, kelas=VII-A Putra, jadwal=6, riwayat=14, ibadah=28`.

---

## Tahap 4 — QR Code, Kartu QR PDF, Scan QR Kamera, GPS & Selfie

Status: **Selesai** (menunggu konfirmasi untuk lanjut ke Tahap 5)

### 1. Paket Baru
- Backend: `barryvdh/laravel-dompdf` v3.1.2, `chillerlan/php-qrcode` v6.0.1 (pure PHP/GD).
- Frontend: `qrcode.react`, `html5-qrcode`.

### 2. Backend (`backend/`)
- Service `GeoDistanceService` (rumus Haversine dalam meter) & `QrCodeImageService` (`QRGdImagePNG` base64 PNG untuk DomPDF).
- Blade PDF view: `resources/views/pdf/qr-cards.blade.php` (desain kartu identitas hijau-putih siap cetak satuan/massal).
- `Admin\QrCardController`: `GET /admin/qr-cards`, `GET /admin/qr-cards/{santri}/pdf`, `GET /admin/qr-cards/bulk/pdf`.
- `Santri\SantriPortalController`: tambahan `GET /santri/qr-card`.
- `Guru\GuruAttendanceController`: `GET /guru/absensi/today`, `POST /guru/absensi/check-in`, `POST /guru/absensi/check-out` (validasi radius GPS server, waktu server, hitung keterlambatan, cegah absensi ganda, simpan selfie di disk privat `local`, catat `ActivityLog`).
- `MediaController`: tambahan `GET /media/absensi-guru/{absensiGuru}/{type}` (dibatasi untuk `admin`, `kepsek`, dan guru pemilik; role lain `403`).
- `Guru\SantriAttendanceController`: `GET /guru/santri-absensi/kelas`, `POST /guru/santri-absensi/scan` (mode `datang`/`pulang`, tolak QR invalid & scan ganda, cek kelas binaan/ajar), `POST /guru/santri-absensi/manual` (`sakit`/`izin`/`alfa`/`izin_pulang`, catat identitas penginput & `ActivityLog`).

### 3. Frontend (`frontend/`)
- Services: `src/services/guruService.ts`, tambahan helper QR pada `adminService.ts` dan `santriService.ts`.
- Halaman baru:
  - `QrCardManagementPage.tsx` (`/admin/kartu-qr` — filter, preview QR, regenerasi, cetak PDF satuan/massal).
  - `SantriQrCardPage.tsx` (`/santri/kartu-qr` — kartu QR digital mobile-friendly).
  - `GuruAbsensiPage.tsx` (`/guru/absensi` — Geolocation API, estimasi jarak, kamera selfie MediaDevices API, absen masuk/pulang).
  - `GuruScanSantriPage.tsx` (`/guru/scan-santri` — scanner `html5-qrcode` mode datang/pulang, fallback input token, dan tab input absensi manual kelas binaan).
- Navigasi & quick-links diperbarui pada `DashboardLayout.tsx`, `GuruDashboardPage.tsx`, `SantriDashboardPage.tsx`, dan `AppRouter.tsx`.

### 4. Hasil Pengujian Tahap 4
- PHPUnit (`php artisan test` pada MySQL `pondok_presensi_test`): **29 passed, 0 failed (349 assertions)**.
- Frontend TypeScript & Build: `npx tsc --noEmit` (`exit 0`), `npm run build` (`exit 0`, 1.10s, 2975 modul).
- Live proxy verification (`http://localhost:5173` → Laravel `127.0.0.1:8000`):
  - Admin QR PDF: `cards=20`, single PDF `application/pdf` (885 KB), bulk PDF `application/pdf` (998 KB).
  - Santri QR: `nis=20260001`, `kelas=VII-A Putra`, `tokenLen=64`.
  - Guru: `radius=150m`, `kelasAssigned=2`, `rosterCount=5`.

---

## Tahap 5 — Pengajuan Izin & Approval, Presensi Sholat Dhuha & Dzuhur, Laporan Excel & PDF

Status: **Selesai** (menunggu konfirmasi untuk lanjut ke Tahap 6)

### 1. Paket Baru
- Backend: `maatwebsite/excel` `^4.0` (`v4.0.8`) & `phpoffice/phpspreadsheet` (`v5.13.0`).

### 2. Backend (`backend/`)
- **Lampiran Terproteksi**: `MediaController::izinLampiran()` (`GET /media/pengajuan-izin/{pengajuanIzin}/lampiran`).
- **Pengajuan Izin & Approval** (mematuhi Rule 8 — absensi tidak berubah sebelum disetujui):
  - `Guru\GuruIzinController` (`GET/POST /guru/izin`).
  - `Kepsek\KepsekIzinController` (`GET /kepsek/izin-guru`, `POST .../approve`, `POST .../reject` — sinkron ke `absensi_gurus` saat disetujui + wajib catatan saat ditolak).
  - `Santri\SantriIzinController` (`GET/POST /santri/izin`).
  - `SantriIzinApprovalController` (`GET /izin-santri`, `POST .../approve`, `POST .../reject` — role `admin|guru`, guru dibatasi kelas binaan/ajar).
- **Presensi Ibadah Terpisah**: `Guru\IbadahAttendanceController` (`GET /guru/presensi-ibadah`, `POST .../scan`, `POST .../manual`) — validasi jadwal aktif, kelas wajib, hak akses guru, cegah duplikat `(santri_id, jenis_kegiatan, tanggal)`, terpisah penuh dari `absensi_santris`.
- **Laporan & Export**:
  - `ReportQueryService` (4 laporan terpisah: `absensi-guru`, `absensi-santri`, `ibadah-dhuha`, `ibadah-dzuhur`).
  - `AttendanceReportExport` (`.xlsx` via Laravel Excel) & `resources/views/pdf/attendance-report.blade.php` (landscape A4 PDF via DomPDF).
  - `ReportController` (read-only `role:admin|kepsek`: `lookups`, JSON report, export Excel, export PDF).

### 3. Frontend (`frontend/`)
- Services: `izinService.ts`, `ibadahService.ts`, `reportService.ts`.
- Halaman baru: `GuruPresensiIbadahPage.tsx`, `GuruIzinPage.tsx`, `KepsekIzinGuruPage.tsx`, `SantriIzinPage.tsx`, `IzinSantriApprovalPage.tsx`, `LaporanPage.tsx`.
- Sidebar, quick-links, dan routing diperbarui di `DashboardLayout.tsx`, `GuruDashboardPage.tsx`, `SantriDashboardPage.tsx`, dan `AppRouter.tsx`.

### 4. Hasil Pengujian Tahap 5
- PHPUnit (`php artisan test` pada MySQL `pondok_presensi_test`): **33 passed, 0 failed (434 assertions)**.
- Frontend TypeScript & Build: `npx tsc --noEmit` (`exit 0`), `npm run build` (`exit 0`, 1.31s, 2984 modul).
- Live proxy verification (`http://localhost:5173` → Laravel `127.0.0.1:8000`):
  - Kepsek: `izinGuru=4`, `dhuhaRows=280`, Excel `.xlsx` (`15.7 KB`), PDF (`953 KB`).
  - Guru: `jadwals=2`, `roster=5`, `izinCount=1`.

---

## Tahap 6 — Pengujian Menyeluruh, Audit Keamanan & Hak Akses, Optimasi & Finalisasi

Status: **SELESAI** (Seluruh Tahap 1–6 selesai & terverifikasi)

### 1. Penguatan Keamanan & Audit Backend
- Middleware baru `App\Http\Middleware\SecurityHeaders` (terpasang global di `bootstrap/app.php`): `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), geolocation=(self), microphone=()`.
- Pengetatan otorisasi media di `MediaController`: `santriPhoto()` dan `guruPhoto()` kini membatasi akses berdasarkan role dan kepemilikan/relasi kelas (`403` untuk pihak tak berwenang).
- Rate limiter `exports` (20/menit) di `AppServiceProvider`, diterapkan pada endpoint export Excel/PDF dan cetak PDF kartu QR.
- Endpoint Audit Log read-only `Admin\ActivityLogController` (`GET /api/v1/admin/activity-logs`, `role:admin`).

### 2. Optimasi & Penyempurnaan Frontend
- Dukungan upload foto profil privat (`FormData`) dan thumbnail avatar pada `SantriManagementPage.tsx` dan `GuruManagementPage.tsx` (`adminService.ts` mendukung `FormData` pada `createGuru`/`updateGuru`).
- Perbaikan peringatan purity React pada `LoginPage.tsx` (`CURRENT_YEAR` di luar render).
- **Route-level Code Splitting** dengan `React.lazy()` + `Suspense` di `AppRouter.tsx` — chunk awal turun dari **1.384 kB** menjadi **349 kB** (`113 kB gzip`) tanpa peringatan ukuran chunk.

### 3. Hasil Pengujian Akhir Tahap 6
- **PHPUnit** (6 suite termasuk `Tahap6SecurityAndRbacMatrixTest` pada MySQL `pondok_presensi_test`): **40 passed, 0 failed (481 assertions)**.
  - Security headers terverifikasi.
  - Matriks isolasi penuh lintas 4 role (`kepsek` tidak dapat memodifikasi absensi, `guru` & `santri` tidak dapat mengakses laporan/admin/kepsek).
  - Anti-spoofing status izin & waktu/keterlambatan absensi guru.
  - Penolakan upload file berbahaya (`.php`, `.txt` → `422`).
  - Keamanan SQL Injection pada pencarian (`' OR '1'='1' --` → `200`, 0 baris).
  - Pencabutan token otomatis saat akun dinonaktifkan di tengah sesi (`403`).
  - Privasi foto santri & akses audit log admin.
- **Frontend**: `npm run lint` (`0 error`), `npx tsc --noEmit` (`exit 0`), `npm run build` (`exit 0`, **934ms**).
- **Live Proxy Verification** (`http://localhost:5173` → Laravel `127.0.0.1:8000` dengan MySQL `pondok_presensi`):
  - Security headers aktif di `/api/health`.
  - Admin: `santri=20`, `logsTotal=7`.
  - Kepsek: `adminLogsStatus=403`, `guruAbsenStatus=403`, `guruReportTotal=84`.
  - Guru: `reportsStatus=403`.
  - Santri: `izinApprovalStatus=403`.
- **Dokumentasi**: `README.md` dan `PROJECT_PROGRESS.md` telah difinalisasi.
