<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolePermissionSeeder extends Seeder
{
    public function run(): void
    {
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        $permissions = [
            // Dashboard
            'dashboard.admin.view',
            'dashboard.kepsek.view',
            'dashboard.guru.view',
            'dashboard.santri.view',

            // Master data
            'santri.view',
            'santri.manage',
            'guru.view',
            'guru.manage',
            'kelas.view',
            'kelas.manage',
            'mapel.view',
            'mapel.manage',
            'jadwal.view',
            'jadwal.manage',
            'tahun-ajaran.manage',

            // Ibadah schedule
            'jadwal-ibadah.view',
            'jadwal-ibadah.manage',

            // QR Card
            'qr-card.view',
            'qr-card.print',
            'qr-card.regenerate',

            // System & users
            'pengaturan.view',
            'pengaturan.manage',
            'users.view',
            'users.manage',
            'audit-log.view',

            // Attendance
            'absensi-guru.self',
            'absensi-guru.view',
            'absensi-santri.scan',
            'absensi-santri.manual',
            'absensi-santri.view',
            'absensi-santri.self',

            // Worship attendance
            'presensi-ibadah.record',
            'presensi-ibadah.view',
            'presensi-ibadah.self',

            // Leave requests
            'izin-guru.create',
            'izin-guru.approve',
            'izin-santri.create',
            'izin-santri.approve',

            // Reports
            'laporan.view',
            'laporan.export',
        ];

        foreach ($permissions as $permission) {
            Permission::findOrCreate($permission, 'web');
        }

        $adminRole = Role::findOrCreate('admin', 'web');
        $kepsekRole = Role::findOrCreate('kepsek', 'web');
        $guruRole = Role::findOrCreate('guru', 'web');
        $santriRole = Role::findOrCreate('santri', 'web');

        $adminRole->syncPermissions($permissions);

        // Kepsek: read-only on attendance & reports, plus approve teacher leave requests
        $kepsekRole->syncPermissions([
            'dashboard.kepsek.view',
            'santri.view',
            'guru.view',
            'kelas.view',
            'jadwal-ibadah.view',
            'absensi-guru.view',
            'absensi-santri.view',
            'presensi-ibadah.view',
            'izin-guru.approve',
            'laporan.view',
            'laporan.export',
        ]);

        $guruRole->syncPermissions([
            'dashboard.guru.view',
            'santri.view',
            'kelas.view',
            'jadwal.view',
            'jadwal-ibadah.view',
            'absensi-guru.self',
            'absensi-santri.scan',
            'absensi-santri.manual',
            'absensi-santri.view',
            'presensi-ibadah.record',
            'presensi-ibadah.view',
            'izin-guru.create',
            'izin-santri.approve',
        ]);

        $santriRole->syncPermissions([
            'dashboard.santri.view',
            'jadwal.view',
            'jadwal-ibadah.view',
            'qr-card.view',
            'absensi-santri.self',
            'presensi-ibadah.self',
            'izin-santri.create',
        ]);

        app()[PermissionRegistrar::class]->forgetCachedPermissions();
    }
}
