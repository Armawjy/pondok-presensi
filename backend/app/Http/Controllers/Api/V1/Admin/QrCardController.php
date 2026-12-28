<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\PengaturanSistem;
use App\Models\QrToken;
use App\Models\Santri;
use App\Services\QrCodeImageService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;

class QrCardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Santri::query()
            ->with(['kelas:id,kode,nama,kelompok_gender', 'activeQrToken'])
            ->where('status_aktif', true);

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('nis', 'like', "%{$search}%")
                    ->orWhere('nama_lengkap', 'like', "%{$search}%");
            });
        }

        if ($request->filled('kelas_id')) {
            $query->where('kelas_id', (int) $request->query('kelas_id'));
        }

        if ($gender = $request->query('jenis_kelamin')) {
            if (in_array($gender, ['putra', 'putri'], true)) {
                $query->where('jenis_kelamin', $gender);
            }
        }

        $santris = $query->orderBy('nama_lengkap')->get();
        $setting = PengaturanSistem::current();

        $cards = $santris->map(function (Santri $santri) use ($request) {
            $token = $this->ensureActiveToken($santri, $request->user()?->id);

            return [
                'id' => $santri->id,
                'nis' => $santri->nis,
                'nama_lengkap' => $santri->nama_lengkap,
                'jenis_kelamin' => $santri->jenis_kelamin,
                'kelas' => $santri->kelas?->nama ?? '-',
                'kelas_id' => $santri->kelas_id,
                'foto_url' => $santri->foto
                    ? "/api/v1/media/santris/{$santri->id}/photo?v=".($santri->updated_at?->timestamp ?? 0)
                    : null,
                'token' => $token->token,
                'token_preview' => substr($token->token, 0, 12).'...',
                'generated_at' => $token->generated_at?->toIso8601String(),
            ];
        })->values();

        return response()->json([
            'data' => [
                'nama_pondok' => $setting?->nama_pondok ?? 'Pondok Pesantren',
                'cards' => $cards,
            ],
        ]);
    }

    public function singlePdf(Request $request, Santri $santri, QrCodeImageService $qrService): Response
    {
        $santri->load(['kelas:id,nama', 'activeQrToken']);
        $token = $this->ensureActiveToken($santri, $request->user()?->id);
        $namaPondok = PengaturanSistem::current()?->nama_pondok ?? 'Pondok Pesantren';

        $cards = [[
            'nis' => $santri->nis,
            'nama_lengkap' => $santri->nama_lengkap,
            'jenis_kelamin' => $santri->jenis_kelamin,
            'kelas' => $santri->kelas?->nama ?? '-',
            'initials' => $this->initials($santri->nama_lengkap),
            'foto_image' => $this->photoDataUri($santri),
            'qr_image' => $qrService->toBase64Png($token->token),
        ]];

        $pdf = Pdf::loadView('pdf.qr-cards', [
            'namaPondok' => $namaPondok,
            'logoDataUri' => $this->logoDataUri(),
            'cards' => $cards,
        ])->setPaper('a4', 'portrait');

        $response = $pdf->stream("kartu-qr-{$santri->nis}.pdf");
        $response->headers->set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');

        return $response;
    }

    public function bulkPdf(Request $request, QrCodeImageService $qrService): Response
    {
        $query = Santri::query()
            ->with(['kelas:id,nama', 'activeQrToken'])
            ->where('status_aktif', true);

        if ($request->filled('kelas_id')) {
            $query->where('kelas_id', (int) $request->query('kelas_id'));
        }

        if ($gender = $request->query('jenis_kelamin')) {
            if (in_array($gender, ['putra', 'putri'], true)) {
                $query->where('jenis_kelamin', $gender);
            }
        }

        $santris = $query->orderBy('nama_lengkap')->get();
        $namaPondok = PengaturanSistem::current()?->nama_pondok ?? 'Pondok Pesantren';

        $cards = $santris->map(function (Santri $santri) use ($request, $qrService) {
            $token = $this->ensureActiveToken($santri, $request->user()?->id);

            return [
                'nis' => $santri->nis,
                'nama_lengkap' => $santri->nama_lengkap,
                'jenis_kelamin' => $santri->jenis_kelamin,
                'kelas' => $santri->kelas?->nama ?? '-',
                'initials' => $this->initials($santri->nama_lengkap),
                'foto_image' => $this->photoDataUri($santri),
                'qr_image' => $qrService->toBase64Png($token->token),
            ];
        })->values()->all();

        $pdf = Pdf::loadView('pdf.qr-cards', [
            'namaPondok' => $namaPondok,
            'logoDataUri' => $this->logoDataUri(),
            'cards' => $cards,
        ])->setPaper('a4', 'portrait');

        $response = $pdf->stream('kartu-qr-santri-massal.pdf');
        $response->headers->set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');

        return $response;
    }

    private function logoDataUri(): ?string
    {
        $logoPath = public_path('images/logo-pondok.png');
        if (! is_file($logoPath)) {
            $logoPath = base_path('../frontend/public/logo-pondok.png');
        }

        if (! is_file($logoPath)) {
            return null;
        }

        $binary = file_get_contents($logoPath);

        return $binary !== false ? 'data:image/png;base64,'.base64_encode($binary) : null;
    }

    private function photoDataUri(Santri $santri): ?string
    {
        if (! $santri->foto || ! Storage::disk('local')->exists($santri->foto)) {
            return null;
        }

        $binary = Storage::disk('local')->get($santri->foto);
        if (! $binary) {
            return null;
        }

        $mime = Storage::disk('local')->mimeType($santri->foto) ?: 'image/jpeg';

        // DomPDF does not natively render WebP reliably — convert to JPEG via GD.
        if ($mime === 'image/webp' && function_exists('imagecreatefromstring')) {
            $image = @imagecreatefromstring($binary);
            if ($image !== false) {
                ob_start();
                imagejpeg($image, null, 85);
                $jpeg = ob_get_clean();
                imagedestroy($image);
                if ($jpeg !== false) {
                    return 'data:image/jpeg;base64,'.base64_encode($jpeg);
                }
            }
        }

        if (! in_array($mime, ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'], true)) {
            return null;
        }

        $normalizedMime = $mime === 'image/jpg' ? 'image/jpeg' : $mime;

        return "data:{$normalizedMime};base64,".base64_encode($binary);
    }

    private function initials(string $name): string
    {
        $parts = preg_split('/\s+/', trim($name)) ?: [];
        $initials = '';
        foreach (array_slice($parts, 0, 2) as $part) {
            $initials .= strtoupper(substr($part, 0, 1));
        }

        return $initials !== '' ? $initials : 'SN';
    }

    private function ensureActiveToken(Santri $santri, ?int $userId): QrToken
    {
        if ($santri->activeQrToken) {
            return $santri->activeQrToken;
        }

        return QrToken::query()->create([
            'santri_id' => $santri->id,
            'token' => QrToken::generateSecureToken(),
            'is_active' => true,
            'generated_by' => $userId,
            'generated_at' => now(),
        ]);
    }
}
