<?php

use App\Http\Controllers\Api\V1\Admin\ActivityLogController;
use App\Http\Controllers\Api\V1\Admin\GuruController;
use App\Http\Controllers\Api\V1\Admin\JadwalController;
use App\Http\Controllers\Api\V1\Admin\JadwalIbadahController;
use App\Http\Controllers\Api\V1\Admin\KelasController;
use App\Http\Controllers\Api\V1\Admin\LookupController;
use App\Http\Controllers\Api\V1\Admin\MataPelajaranController;
use App\Http\Controllers\Api\V1\Admin\PengaturanSistemController;
use App\Http\Controllers\Api\V1\Admin\QrCardController;
use App\Http\Controllers\Api\V1\Admin\SantriController;
use App\Http\Controllers\Api\V1\Admin\TahunAjaranController;
use App\Http\Controllers\Api\V1\Admin\UserManagementController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\Guru\GuruAttendanceController;
use App\Http\Controllers\Api\V1\Guru\GuruIzinController;
use App\Http\Controllers\Api\V1\Guru\IbadahAttendanceController;
use App\Http\Controllers\Api\V1\Guru\PertemuanController;
use App\Http\Controllers\Api\V1\Guru\SantriAttendanceController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\Kepsek\KepsekIzinController;
use App\Http\Controllers\Api\V1\MediaController;
use App\Http\Controllers\Api\V1\PertemuanMonitoringController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\Santri\SantriIzinController;
use App\Http\Controllers\Api\V1\Santri\SantriPortalController;
use App\Http\Controllers\Api\V1\SantriIzinApprovalController;
use Illuminate\Support\Facades\Route;

Route::get('/health', [HealthController::class, 'check'])->name('api.health');

Route::prefix('v1')->group(function () {
    Route::post('/auth/login', [AuthController::class, 'login'])
        ->middleware('throttle:login')
        ->name('api.auth.login');

    Route::middleware(['auth:sanctum', 'active', 'throttle:api'])->group(function () {
        Route::post('/auth/logout', [AuthController::class, 'logout'])->name('api.auth.logout');
        Route::get('/auth/me', [AuthController::class, 'me'])->name('api.auth.me');
        Route::post('/auth/profile', [AuthController::class, 'updateProfile'])->name('api.auth.profile.update');
        Route::delete('/auth/profile/avatar', [AuthController::class, 'deleteAvatar'])->name('api.auth.profile.avatar.delete');

        // Protected media streaming
        Route::get('/media/users/{user}/avatar', [MediaController::class, 'userAvatar']);
        Route::get('/media/santris/{santri}/photo', [MediaController::class, 'santriPhoto']);
        Route::get('/media/gurus/{guru}/photo', [MediaController::class, 'guruPhoto']);
        Route::get('/media/absensi-guru/{absensiGuru}/{type}', [MediaController::class, 'guruSelfie'])
            ->whereIn('type', ['masuk', 'pulang']);
        Route::get('/media/pengajuan-izin/{pengajuanIzin}/lampiran', [MediaController::class, 'izinLampiran']);

        // Shared read-only reports (Admin & Kepsek)
        Route::prefix('reports')->middleware('role:admin|kepsek')->group(function () {
            Route::get('/lookups', [ReportController::class, 'lookups']);
            Route::get('/{type}', [ReportController::class, 'show']);
            Route::get('/{type}/export/excel', [ReportController::class, 'exportExcel'])
                ->middleware('throttle:exports');
            Route::get('/{type}/export/pdf', [ReportController::class, 'exportPdf'])
                ->middleware('throttle:exports');
        });

        // Shared read-only pertemuan monitoring (Admin & Kepsek)
        Route::prefix('pertemuan-monitoring')->middleware('role:admin|kepsek')->group(function () {
            Route::get('/', [PertemuanMonitoringController::class, 'index']);
            Route::get('/{pertemuan}', [PertemuanMonitoringController::class, 'show']);
        });

        // Shared santri leave approval (Admin & Guru)
        Route::prefix('izin-santri')->middleware('role:admin|guru')->group(function () {
            Route::get('/', [SantriIzinApprovalController::class, 'index']);
            Route::post('/{pengajuanIzin}/approve', [SantriIzinApprovalController::class, 'approve']);
            Route::post('/{pengajuanIzin}/reject', [SantriIzinApprovalController::class, 'reject']);
        });

        // Admin routes
        Route::prefix('admin')->middleware('role:admin')->group(function () {
            Route::get('/dashboard', [DashboardController::class, 'admin'])->name('api.admin.dashboard');
            Route::get('/lookups', [LookupController::class, 'index']);

            Route::apiResource('santris', SantriController::class);
            Route::post('/santris/{santri}/regenerate-qr', [SantriController::class, 'regenerateQr']);

            Route::get('/qr-cards', [QrCardController::class, 'index']);
            Route::get('/qr-cards/bulk/pdf', [QrCardController::class, 'bulkPdf'])
                ->middleware('throttle:exports');
            Route::get('/qr-cards/{santri}/pdf', [QrCardController::class, 'singlePdf'])
                ->middleware('throttle:exports');

            Route::apiResource('gurus', GuruController::class);

            Route::apiResource('kelas', KelasController::class)->parameters(['kelas' => 'kelas']);
            Route::post('/kelas/{kelas}/assign-santris', [KelasController::class, 'assignSantris']);

            Route::apiResource('mata-pelajarans', MataPelajaranController::class)->except(['show']);

            Route::get('/tahun-ajarans', [TahunAjaranController::class, 'index']);
            Route::post('/tahun-ajarans', [TahunAjaranController::class, 'store']);
            Route::put('/tahun-ajarans/{tahunAjaran}', [TahunAjaranController::class, 'update']);
            Route::post('/tahun-ajarans/{tahunAjaran}/activate', [TahunAjaranController::class, 'activate']);
            Route::post('/semesters/{semester}/activate', [TahunAjaranController::class, 'activateSemester']);

            Route::apiResource('jadwals', JadwalController::class)->except(['show']);

            Route::patch('/pertemuan/jadwal/{jadwal}/target', [PertemuanMonitoringController::class, 'updateTarget']);
            Route::delete('/pertemuan/{pertemuan}', [PertemuanMonitoringController::class, 'destroy']);

            Route::get('/jadwal-ibadah', [JadwalIbadahController::class, 'index']);
            Route::post('/jadwal-ibadah', [JadwalIbadahController::class, 'store']);
            Route::put('/jadwal-ibadah/{jadwalIbadah}', [JadwalIbadahController::class, 'update']);
            Route::patch('/jadwal-ibadah/{jadwalIbadah}/toggle', [JadwalIbadahController::class, 'toggle']);
            Route::get('/jadwal-ibadah/{jadwalIbadah}/histories', [JadwalIbadahController::class, 'histories']);
            Route::delete('/jadwal-ibadah/{jadwalIbadah}', [JadwalIbadahController::class, 'destroy']);

            Route::get('/pengaturan', [PengaturanSistemController::class, 'show']);
            Route::put('/pengaturan', [PengaturanSistemController::class, 'update']);

            Route::get('/activity-logs', [ActivityLogController::class, 'index']);

            Route::apiResource('users', UserManagementController::class)->except(['show']);
            Route::patch('/users/{user}/toggle-active', [UserManagementController::class, 'toggleActive']);
            Route::post('/users/{user}/reset-password', [UserManagementController::class, 'resetPassword']);
        });

        // Kepsek routes
        Route::prefix('kepsek')->middleware('role:kepsek')->group(function () {
            Route::get('/dashboard', [DashboardController::class, 'kepsek'])->name('api.kepsek.dashboard');
            Route::get('/izin-guru', [KepsekIzinController::class, 'index']);
            Route::post('/izin-guru/{pengajuanIzin}/approve', [KepsekIzinController::class, 'approve']);
            Route::post('/izin-guru/{pengajuanIzin}/reject', [KepsekIzinController::class, 'reject']);
        });

        // Guru routes
        Route::prefix('guru')->middleware('role:guru')->group(function () {
            Route::get('/dashboard', [DashboardController::class, 'guru'])->name('api.guru.dashboard');

            Route::get('/absensi/today', [GuruAttendanceController::class, 'today']);
            Route::post('/absensi/check-in', [GuruAttendanceController::class, 'checkIn']);
            Route::post('/absensi/check-out', [GuruAttendanceController::class, 'checkOut']);

            Route::get('/santri-absensi/kelas', [SantriAttendanceController::class, 'kelasRoster']);
            Route::post('/santri-absensi/scan', [SantriAttendanceController::class, 'scanQr']);
            Route::post('/santri-absensi/manual', [SantriAttendanceController::class, 'manualInput']);
            Route::post('/santri-absensi/mark-remaining-alfa', [SantriAttendanceController::class, 'markRemainingAlfa']);

            Route::get('/presensi-ibadah', [IbadahAttendanceController::class, 'index']);
            Route::post('/presensi-ibadah/scan', [IbadahAttendanceController::class, 'scanQr']);
            Route::post('/presensi-ibadah/manual', [IbadahAttendanceController::class, 'manualInput']);
            Route::post('/presensi-ibadah/mark-remaining-absent', [IbadahAttendanceController::class, 'markRemainingAbsent']);

            Route::get('/pertemuan', [PertemuanController::class, 'index']);
            Route::post('/pertemuan', [PertemuanController::class, 'store']);
            Route::get('/pertemuan/{pertemuan}', [PertemuanController::class, 'show']);
            Route::put('/pertemuan/{pertemuan}', [PertemuanController::class, 'update']);
            Route::post('/pertemuan/{pertemuan}/scan', [PertemuanController::class, 'scanQr']);
            Route::post('/pertemuan/{pertemuan}/manual', [PertemuanController::class, 'manualInput']);
            Route::post('/pertemuan/{pertemuan}/hadir-semua', [PertemuanController::class, 'hadirSemua']);
            Route::post('/pertemuan/{pertemuan}/tandai-alfa', [PertemuanController::class, 'tandaiAlfa']);

            Route::get('/izin', [GuruIzinController::class, 'index']);
            Route::post('/izin', [GuruIzinController::class, 'store']);
        });

        // Santri routes
        Route::prefix('santri')->middleware('role:santri')->group(function () {
            Route::get('/dashboard', [DashboardController::class, 'santri'])->name('api.santri.dashboard');
            Route::get('/jadwal', [SantriPortalController::class, 'jadwal']);
            Route::get('/riwayat-kehadiran', [SantriPortalController::class, 'riwayatKehadiran']);
            Route::get('/riwayat-kehadiran/pdf', [SantriPortalController::class, 'riwayatKehadiranPdf'])
                ->middleware('throttle:exports');
            Route::get('/ibadah', [SantriPortalController::class, 'ibadah']);
            Route::get('/pertemuan', [SantriPortalController::class, 'pertemuan']);
            Route::get('/qr-card', [SantriPortalController::class, 'qrCard']);

            Route::get('/izin', [SantriIzinController::class, 'index']);
            Route::post('/izin', [SantriIzinController::class, 'store']);
        });
    });
});
