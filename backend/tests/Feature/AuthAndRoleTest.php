<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AuthAndRoleTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_health_endpoint_reports_connected_mysql_database(): void
    {
        $response = $this->getJson('/api/health');

        $response->assertOk()
            ->assertJson([
                'status' => 'ok',
                'database' => 'connected',
            ]);
    }

    public function test_guest_cannot_access_me_or_role_dashboards(): void
    {
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();
        $this->getJson('/api/v1/admin/dashboard')->assertUnauthorized();
        $this->getJson('/api/v1/kepsek/dashboard')->assertUnauthorized();
        $this->getJson('/api/v1/guru/dashboard')->assertUnauthorized();
        $this->getJson('/api/v1/santri/dashboard')->assertUnauthorized();
    }

    public function test_all_four_roles_can_login_with_email_and_username(): void
    {
        $cases = [
            ['email' => 'admin@pondok.test', 'username' => 'admin', 'role' => 'admin', 'redirect' => '/admin/dashboard'],
            ['email' => 'kepsek@pondok.test', 'username' => 'kepsek', 'role' => 'kepsek', 'redirect' => '/kepsek/dashboard'],
            ['email' => 'guru@pondok.test', 'username' => 'guru', 'role' => 'guru', 'redirect' => '/guru/dashboard'],
            ['email' => 'santri@pondok.test', 'username' => 'santri', 'role' => 'santri', 'redirect' => '/santri/dashboard'],
        ];

        foreach ($cases as $case) {
            $emailLogin = $this->postJson('/api/v1/auth/login', [
                'login' => $case['email'],
                'password' => 'password123',
            ]);

            $emailLogin->assertOk()
                ->assertJsonPath('user.role', $case['role'])
                ->assertJsonPath('user.redirect_to', $case['redirect'])
                ->assertJsonStructure(['token', 'user' => ['id', 'name', 'username', 'email', 'role', 'roles', 'permissions', 'redirect_to']]);

            $usernameLogin = $this->postJson('/api/v1/auth/login', [
                'login' => $case['username'],
                'password' => 'password123',
            ]);

            $usernameLogin->assertOk()
                ->assertJsonPath('user.role', $case['role'])
                ->assertJsonPath('user.redirect_to', $case['redirect']);
        }
    }

    public function test_invalid_password_is_rejected(): void
    {
        $response = $this->postJson('/api/v1/auth/login', [
            'login' => 'admin@pondok.test',
            'password' => 'salah-password',
        ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors(['login']);
    }

    public function test_inactive_user_cannot_login(): void
    {
        $user = User::query()->create([
            'name' => 'Akun Nonaktif',
            'username' => 'nonaktif',
            'email' => 'nonaktif@pondok.test',
            'password' => Hash::make('password123'),
            'is_active' => false,
        ]);
        $user->assignRole('santri');

        $response = $this->postJson('/api/v1/auth/login', [
            'login' => 'nonaktif@pondok.test',
            'password' => 'password123',
        ]);

        $response->assertForbidden();
    }

    public function test_login_endpoint_is_rate_limited(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/v1/auth/login', [
                'login' => 'ratelimit@pondok.test',
                'password' => 'wrong',
            ])->assertUnprocessable();
        }

        $this->postJson('/api/v1/auth/login', [
            'login' => 'ratelimit@pondok.test',
            'password' => 'wrong',
        ])->assertStatus(429);
    }

    public function test_cross_role_dashboard_authorization_is_enforced(): void
    {
        $endpoints = [
            'admin' => '/api/v1/admin/dashboard',
            'kepsek' => '/api/v1/kepsek/dashboard',
            'guru' => '/api/v1/guru/dashboard',
            'santri' => '/api/v1/santri/dashboard',
        ];

        foreach ($endpoints as $role => $ownEndpoint) {
            $user = User::query()->role($role)->firstOrFail();
            $token = $user->createToken('test-token')->plainTextToken;

            $this->app['auth']->forgetGuards();
            $this->withHeader('Authorization', 'Bearer '.$token)
                ->getJson($ownEndpoint)
                ->assertOk()
                ->assertJsonPath('data.role', $role);

            foreach ($endpoints as $otherRole => $otherEndpoint) {
                if ($otherRole === $role) {
                    continue;
                }

                $this->app['auth']->forgetGuards();
                $this->withHeader('Authorization', 'Bearer '.$token)
                    ->getJson($otherEndpoint)
                    ->assertForbidden();
            }
        }
    }

    public function test_logout_revokes_personal_access_token(): void
    {
        $login = $this->postJson('/api/v1/auth/login', [
            'login' => 'admin@pondok.test',
            'password' => 'password123',
        ])->assertOk();

        $token = $login->json('token');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/v1/auth/logout')
            ->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_stateful_spa_cookie_and_csrf_auth_flow_works(): void
    {
        $origin = 'http://localhost:5173';

        $this->withHeaders(['Origin' => $origin, 'Referer' => $origin.'/'])
            ->get('/sanctum/csrf-cookie')
            ->assertNoContent();

        $this->withHeaders(['Origin' => $origin, 'Referer' => $origin.'/'])
            ->postJson('/api/v1/auth/login', [
                'login' => 'admin@pondok.test',
                'password' => 'password123',
            ])
            ->assertOk()
            ->assertJsonPath('user.role', 'admin')
            ->assertJsonPath('user.redirect_to', '/admin/dashboard');

        $this->withHeaders(['Origin' => $origin, 'Referer' => $origin.'/'])
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('user.email', 'admin@pondok.test');

        $this->withHeaders(['Origin' => $origin, 'Referer' => $origin.'/'])
            ->getJson('/api/v1/admin/dashboard')
            ->assertOk()
            ->assertJsonPath('data.role', 'admin')
            ->assertJsonPath('data.summary.total_users', User::query()->count());

        $this->withHeaders(['Origin' => $origin, 'Referer' => $origin.'/'])
            ->postJson('/api/v1/auth/logout')
            ->assertOk();
    }

    public function test_unauthenticated_html_request_to_api_export_returns_401_not_500(): void
    {
        $this->get('/api/v1/reports/absensi-santri/export/pdf', [
            'Accept' => 'text/html,application/xhtml+xml',
        ])
            ->assertUnauthorized()
            ->assertJsonStructure(['message']);
    }

    public function test_authenticated_user_can_update_profile_upload_and_delete_avatar(): void
    {
        Storage::fake('local');

        $admin = User::query()->role('admin')->firstOrFail();
        $token = $admin->createToken('profile-test')->plainTextToken;

        $updateRes = $this->withHeader('Authorization', 'Bearer '.$token)
            ->post('/api/v1/auth/profile', [
                'name' => 'Admin Ulul Albab',
                'username' => 'admin_ulul',
                'email' => 'admin_ulul@pondok.test',
                'avatar' => UploadedFile::fake()->image('avatar.png', 200, 200),
            ], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('user.name', 'Admin Ulul Albab')
            ->assertJsonPath('user.username', 'admin_ulul')
            ->assertJsonPath('user.email', 'admin_ulul@pondok.test')
            ->assertJsonPath('user.has_avatar', true);

        $avatarUrl = $updateRes->json('user.avatar_url');
        $this->assertNotEmpty($avatarUrl);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->get($avatarUrl)
            ->assertOk();

        // Wrong current password rejected
        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/v1/auth/profile', [
                'name' => 'Admin Ulul Albab',
                'username' => 'admin_ulul',
                'email' => 'admin_ulul@pondok.test',
                'current_password' => 'salah-banget',
                'password' => 'passwordbaru123',
                'password_confirmation' => 'passwordbaru123',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['current_password']);

        // Valid password change succeeds
        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/v1/auth/profile', [
                'name' => 'Admin Ulul Albab',
                'username' => 'admin_ulul',
                'email' => 'admin_ulul@pondok.test',
                'current_password' => 'password123',
                'password' => 'passwordbaru123',
                'password_confirmation' => 'passwordbaru123',
            ])
            ->assertOk();

        $this->assertTrue(Hash::check('passwordbaru123', $admin->fresh()->password));

        // Delete avatar succeeds
        $this->withHeader('Authorization', 'Bearer '.$token)
            ->deleteJson('/api/v1/auth/profile/avatar')
            ->assertOk()
            ->assertJsonPath('user.has_avatar', false)
            ->assertJsonPath('user.avatar_url', null);
    }
}
