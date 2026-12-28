<!doctype html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>{{ $report['title'] }}</title>
    <style>
        @page { margin: 14mm 12mm; }
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 8px;
            color: #0f172a;
            margin: 0;
        }
        .kop-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 6px;
        }
        .kop-table td {
            border: none;
            padding: 0;
            vertical-align: middle;
        }
        .kop-logo {
            width: 72px;
            text-align: center;
        }
        .kop-logo img {
            width: 64px;
            height: 64px;
        }
        .kop-text {
            text-align: center;
            color: #064e3b;
            padding-right: 16px;
        }
        .kop-sub {
            font-size: 11pt;
            font-weight: bold;
            letter-spacing: 0.4px;
            margin: 0;
        }
        .kop-main {
            font-size: 14pt;
            font-weight: bold;
            letter-spacing: 0.6px;
            margin: 2px 0 0;
        }
        .address-box {
            border: 1.2px solid #064e3b;
            padding: 4px 10px;
            text-align: center;
            color: #064e3b;
            font-size: 8pt;
            margin-bottom: 12px;
        }
        .doc-title {
            text-align: center;
            font-size: 11.5pt;
            font-weight: bold;
            color: #0f172a;
            margin: 2px 0 10px;
            letter-spacing: 0.4px;
        }
        .meta-table {
            border-collapse: collapse;
            margin-bottom: 10px;
            font-size: 8pt;
        }
        .meta-table td {
            border: none;
            padding: 1.5px 4px 1.5px 0;
            vertical-align: top;
        }
        .meta-label {
            width: 96px;
            color: #334155;
        }
        .meta-sep {
            width: 10px;
            text-align: center;
            color: #334155;
        }
        .meta-val {
            font-weight: bold;
            color: #0f172a;
        }
        table.data-table {
            width: 100%;
            border-collapse: collapse;
        }
        table.data-table th {
            background: #f0fdf4;
            color: #064e3b;
            text-align: center;
            padding: 5px 4px;
            font-size: 7.2px;
            font-weight: bold;
            border: 1px solid #1e293b;
        }
        table.data-table td {
            padding: 4px 4px;
            border: 1px solid #1e293b;
            font-size: 7.1px;
            vertical-align: middle;
        }
        .text-center {
            text-align: center;
        }
        .text-right {
            text-align: right;
        }
        tr.summary-row td {
            background: #f8fafc;
            font-weight: bold;
            font-size: 7.4px;
            padding: 5px 6px;
            color: #0f172a;
        }
        .signature-wrap {
            margin-top: 24px;
            width: 100%;
            page-break-inside: avoid;
        }
        .signature-box {
            width: 220px;
            margin-left: auto;
            text-align: center;
            font-size: 8pt;
            color: #0f172a;
        }
        .signature-box p {
            margin: 2px 0;
        }
        .signature-space {
            height: 55px;
        }
        .signature-name {
            font-weight: bold;
            text-decoration: underline;
        }
    </style>
</head>
<body>
    <table class="kop-table">
        <tr>
            <td class="kop-logo">
                @if(! empty($logoDataUri))
                    <img src="{{ $logoDataUri }}" alt="Logo Pondok">
                @endif
            </td>
            <td class="kop-text">
                <p class="kop-sub">SISTEM INFORMASI PRESENSI</p>
                <p class="kop-main">{{ strtoupper($namaPondok) }}</p>
            </td>
        </tr>
    </table>

    <div class="address-box">
        Alamat : {{ $alamatPondok }}
    </div>

    <div class="doc-title">{{ strtoupper($report['title']) }}</div>

    <table class="meta-table">
        <tr>
            <td class="meta-label">Periode</td>
            <td class="meta-sep">:</td>
            <td class="meta-val">{{ $report['period'] }}</td>
        </tr>
        @if(($report['type'] ?? '') !== 'absensi-guru')
            <tr>
                <td class="meta-label">Kelas</td>
                <td class="meta-sep">:</td>
                <td class="meta-val">{{ $kelasLabel }}</td>
            </tr>
            <tr>
                <td class="meta-label">Putra / Putri</td>
                <td class="meta-sep">:</td>
                <td class="meta-val">{{ $genderLabel }}</td>
            </tr>
        @endif
        <tr>
            <td class="meta-label">Status</td>
            <td class="meta-sep">:</td>
            <td class="meta-val">{{ $statusLabel }}</td>
        </tr>
        <tr>
            <td class="meta-label">Tanggal Cetak</td>
            <td class="meta-sep">:</td>
            <td class="meta-val">{{ $printedAt }} WITA</td>
        </tr>
    </table>

    @php
        $totalCols = count($report['columns']) + 1;
        $summaryLeftCols = max(1, $totalCols - 2);
    @endphp

    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 24px;">No</th>
                @foreach($report['columns'] as $col)
                    <th>{{ $col }}</th>
                @endforeach
            </tr>
        </thead>
        <tbody>
            @forelse($report['rows'] as $i => $row)
                <tr>
                    <td class="text-center">{{ $i + 1 }}</td>
                    @foreach($row as $cell)
                        <td>{{ $cell }}</td>
                    @endforeach
                </tr>
            @empty
                <tr>
                    <td colspan="{{ $totalCols }}" class="text-center" style="padding: 14px;">
                        Tidak ada data pada periode dan filter ini.
                    </td>
                </tr>
            @endforelse
            <tr class="summary-row">
                <td colspan="{{ $summaryLeftCols }}" class="text-right">
                    Total: {{ $report['summary']['total'] }}
                    &nbsp;|&nbsp; Hadir: {{ $report['summary']['hadir'] }}
                    @isset($report['summary']['terlambat'])
                        &nbsp;|&nbsp; Terlambat: {{ $report['summary']['terlambat'] }}
                    @endisset
                    @isset($report['summary']['alfa'])
                        &nbsp;|&nbsp; Alfa: {{ $report['summary']['alfa'] }}
                    @endisset
                    @isset($report['summary']['tidak_hadir'])
                        &nbsp;|&nbsp; Tidak Hadir: {{ $report['summary']['tidak_hadir'] }}
                    @endisset
                </td>
                <td colspan="2" class="text-center">
                    Persentase: {{ $report['summary']['persentase_hadir'] }}%
                </td>
            </tr>
        </tbody>
    </table>

    <div class="signature-wrap">
        <div class="signature-box">
            <p>Makassar, {{ $tanggalCetakIndo }}</p>
            <p>Mengetahui,</p>
            <p>Kepala Sekolah / Pimpinan Pondok</p>
            <div class="signature-space"></div>
            <p class="signature-name">{{ $kepsekName }}</p>
        </div>
    </div>
</body>
</html>
