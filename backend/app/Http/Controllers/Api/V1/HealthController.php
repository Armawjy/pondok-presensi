<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Throwable;

class HealthController extends Controller
{
    public function check(): JsonResponse
    {
        try {
            DB::connection()->getPdo();
            $databaseName = DB::connection()->getDatabaseName();

            return response()->json([
                'status' => 'ok',
                'app' => config('app.name'),
                'laravel_version' => app()->version(),
                'database' => 'connected',
                'database_name' => $databaseName,
                'server_time' => now()->toIso8601String(),
                'timezone' => config('app.timezone'),
            ]);
        } catch (Throwable $e) {
            return response()->json([
                'status' => 'error',
                'app' => config('app.name'),
                'laravel_version' => app()->version(),
                'database' => 'disconnected',
                'server_time' => now()->toIso8601String(),
                'timezone' => config('app.timezone'),
            ], 503);
        }
    }
}
