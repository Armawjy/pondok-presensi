<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        $accounts = [
            [
                'name' => 'Administrator Pondok',
                'username' => 'admin',
                'email' => 'admin@pondok.test',
                'password' => 'password123',
                'role' => 'admin',
            ],
            [
                'name' => 'KH. Ahmad Fauzi (Kepala Sekolah)',
                'username' => 'kepsek',
                'email' => 'kepsek@pondok.test',
                'password' => 'password123',
                'role' => 'kepsek',
            ],
            [
                'name' => 'Ustadz Muhammad Ridwan',
                'username' => 'guru',
                'email' => 'guru@pondok.test',
                'password' => 'password123',
                'role' => 'guru',
            ],
            [
                'name' => 'Abdullah Faqih',
                'username' => 'santri',
                'email' => 'santri@pondok.test',
                'password' => 'password123',
                'role' => 'santri',
            ],
        ];

        foreach ($accounts as $account) {
            $user = User::query()->withTrashed()->updateOrCreate(
                ['email' => $account['email']],
                [
                    'name' => $account['name'],
                    'username' => $account['username'],
                    'password' => Hash::make($account['password']),
                    'is_active' => true,
                    'email_verified_at' => now(),
                    'deleted_at' => null,
                ],
            );

            $user->syncRoles([$account['role']]);
        }
    }
}
