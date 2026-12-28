<?php

namespace App\Http\Controllers\Api\V1;

use App\Exports\AttendanceReportExport;
use App\Http\Controllers\Controller;
use App\Models\Kelas;
use App\Models\PengaturanSistem;
use App\Models\User;
use App\Services\ReportQueryService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ReportController extends Controller
{
    public function lookups(): JsonResponse
    {
        return response()->json([
            'data' => [
                'kelas' => Kelas::query()->where('is_active', true)->orderBy('nama')->get(['id', 'kode', 'nama', 'kelompok_gender']),
            ],
        ]);
    }

    public function show(Request $request, string $type, ReportQueryService $service): JsonResponse
    {
        return response()->json([
            'data' => $service->build($type, $request),
        ]);
    }

    public function exportExcel(Request $request, string $type, ReportQueryService $service): BinaryFileResponse
    {
        $report = $service->build($type, $request);
        $filename = "{$type}-".now()->format('Ymd-His').'.xlsx';

        return Excel::download(
            new AttendanceReportExport($report['title'], $report['columns'], $report['rows']),
            $filename,
        );
    }

    public function exportPdf(Request $request, string $type, ReportQueryService $service): Response
    {
        $report = $service->build($type, $request);
        $setting = PengaturanSistem::current();
        $namaPondok = $setting?->nama_pondok ?? 'Pondok Pesantren Ulul Albab Makassar';
        $alamatPondok = $setting?->alamat_pondok ?? 'Makassar, Sulawesi Selatan';

        $logoPath = public_path('images/logo-pondok.png');
        if (! is_file($logoPath)) {
            $logoPath = base_path('../frontend/public/logo-pondok.png');
        }
        $logoDataUri = is_file($logoPath)
            ? 'data:image/png;base64,'.base64_encode((string) file_get_contents($logoPath))
            : null;

        $filters = $report['filters'] ?? [];
        $kelasId = $filters['kelasId'] ?? null;
        $kelasLabel = $kelasId ? (Kelas::query()->whereKey($kelasId)->value('nama') ?? 'Semua Kelas') : 'Semua Kelas';
        $genderVal = $filters['gender'] ?? null;
        $genderLabel = $genderVal ? ucfirst((string) $genderVal) : 'Semua';
        $statusVal = $filters['status'] ?? null;
        $statusLabel = $statusVal ? ucfirst(str_replace('_', ' ', (string) $statusVal)) : 'Semua Status';

        $kepsekName = User::query()->role('kepsek')->value('name') ?? 'Kepala Sekolah';

        $bulanIndo = [
            1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April',
            5 => 'Mei', 6 => 'Juni', 7 => 'Juli', 8 => 'Agustus',
            9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember',
        ];
        $now = now();
        $tanggalCetakIndo = $now->day.' '.($bulanIndo[$now->month] ?? $now->format('F')).' '.$now->year;

        $pdf = Pdf::loadView('pdf.attendance-report', [
            'namaPondok' => $namaPondok,
            'alamatPondok' => $alamatPondok,
            'logoDataUri' => $logoDataUri,
            'report' => $report,
            'kelasLabel' => $kelasLabel,
            'genderLabel' => $genderLabel,
            'statusLabel' => $statusLabel,
            'kepsekName' => $kepsekName,
            'printedAt' => $now->format('d/m/Y H:i'),
            'tanggalCetakIndo' => $tanggalCetakIndo,
        ])->setPaper('a4', 'portrait');

        $response = $pdf->stream("{$type}-".$now->format('Ymd-His').'.pdf');
        $response->headers->set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');

        return $response;
    }
}
