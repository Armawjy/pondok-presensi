<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        RateLimiter::for('login', function (Request $request) {
            $identifier = Str::lower((string) $request->input('login', $request->input('email', '')));
            $key = $identifier.'|'.$request->ip();

            return Limit::perMinute(5)->by($key)->response(function (Request $req, array $headers) {
                return response()->json([
                    'message' => 'Terlalu banyak percobaan login. Silakan tunggu 1 menit sebelum mencoba kembali.',
                ], 429, $headers);
            });
        });

        RateLimiter::for('api', function (Request $request) {
            return Limit::perMinute(60)->by($request->user()?->id ?: $request->ip());
        });

        RateLimiter::for('exports', function (Request $request) {
            return Limit::perMinute(20)->by($request->user()?->id ?: $request->ip())->response(function (Request $req, array $headers) {
                return response()->json([
                    'message' => 'Terlalu banyak permintaan export/PDF. Silakan tunggu sebentar.',
                ], 429, $headers);
            });
        });
    }
}
