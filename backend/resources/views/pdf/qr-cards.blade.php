<!doctype html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Kartu QR Santri — {{ $namaPondok }}</title>
    <style>
        @page {
            margin: 12mm 10mm;
        }
        * {
            box-sizing: border-box;
        }
        body {
            font-family: DejaVu Sans, sans-serif;
            margin: 0;
            padding: 0;
            color: #0f172a;
            font-size: 10px;
        }
        .page-title {
            margin-bottom: 12px;
            border-bottom: 2px solid #065f46;
            padding-bottom: 8px;
        }
        .page-title table {
            margin: 0 auto;
            border-collapse: collapse;
        }
        .page-title td {
            border: none;
            padding: 0 6px;
            vertical-align: middle;
        }
        .page-title img {
            width: 38px;
            height: 38px;
            display: block;
        }
        .page-title h1 {
            margin: 0;
            font-size: 14px;
            line-height: 1.2;
            color: #064e3b;
        }
        .page-title p {
            margin: 2px 0 0;
            font-size: 8.5px;
            line-height: 1.2;
            color: #475569;
        }
        .single-wrapper {
            width: 440px;
            margin: 24px auto 0;
        }
        table.grid {
            width: 100%;
            border-collapse: separate;
            border-spacing: 7px;
        }
        td.card-cell {
            width: 50%;
            vertical-align: top;
            padding: 0;
        }
        .card {
            border: 1.5px solid #065f46;
            border-radius: 10px;
            overflow: hidden;
            page-break-inside: avoid;
            background: #ffffff;
        }
        .card-header {
            background-color: #064e3b;
            color: #ffffff;
            padding: 7px 10px;
        }
        .card-header table {
            width: 100%;
            border-collapse: collapse;
        }
        .card-header td {
            border: none;
            padding: 0;
            vertical-align: middle;
        }
        .card-header td.logo-cell {
            width: 38px;
            padding-right: 8px;
            vertical-align: middle;
        }
        .card-header td.title-cell {
            vertical-align: middle;
        }
        .card-header .logo-box {
            width: 30px;
            height: 30px;
            background: transparent;
            border-radius: 0;
            padding: 0;
            text-align: center;
        }
        .card-header .logo-box img {
            width: 30px;
            height: 30px;
            display: block;
            margin: 0 auto;
        }
        .card-header .pondok {
            font-size: 9.5px;
            font-weight: bold;
            margin: 0;
            line-height: 1.2;
        }
        .card-header .subtitle {
            font-size: 7px;
            color: #a7f3d0;
            margin: 2px 0 0;
            line-height: 1.2;
            text-transform: uppercase;
            letter-spacing: 0.6px;
        }
        .card-body {
            padding: 10px;
        }
        table.inner {
            width: 100%;
            border-collapse: collapse;
        }
        .qr-col {
            width: 78px;
            vertical-align: middle;
            text-align: center;
        }
        .qr-box {
            border: 1px solid #cbd5e1;
            border-radius: 6px;
            padding: 3px;
            display: inline-block;
            background: #ffffff;
        }
        .qr-box img {
            width: 68px;
            height: 68px;
            display: block;
        }
        .info-col {
            vertical-align: middle;
            padding: 0 8px;
        }
        .name {
            font-size: 11px;
            font-weight: bold;
            color: #064e3b;
            margin: 0 0 4px;
            line-height: 1.25;
        }
        .meta-row {
            margin: 2.5px 0;
            font-size: 9px;
            color: #334155;
            line-height: 1.2;
        }
        .meta-label {
            color: #64748b;
            font-size: 8px;
        }
        .badge {
            display: inline-block;
            background: #d1fae5;
            color: #065f46;
            font-size: 7.5px;
            font-weight: bold;
            padding: 2px 6px;
            border-radius: 4px;
            margin-top: 5px;
            text-transform: uppercase;
        }
        .photo-col {
            width: 62px;
            vertical-align: middle;
            text-align: right;
        }
        .photo-frame {
            width: 56px;
            height: 70px;
            border: 1.5px solid #a7f3d0;
            border-radius: 6px;
            overflow: hidden;
            display: inline-block;
            background: #ecfdf5;
            text-align: center;
        }
        .photo-frame img {
            width: 56px;
            height: 70px;
            display: block;
            object-fit: cover;
        }
        .photo-fallback {
            width: 56px;
            height: 70px;
            line-height: 70px;
            text-align: center;
            font-size: 16px;
            font-weight: bold;
            color: #065f46;
            background: #ecfdf5;
        }
        .card-footer {
            background: #f0fdf4;
            border-top: 1px solid #bbf7d0;
            padding: 4px 10px;
            font-size: 7.5px;
            color: #065f46;
            text-align: center;
        }

        /* Enlarged centered layout for single-card print */
        .card-single {
            border-width: 2px;
            border-radius: 14px;
        }
        .card-single .card-header {
            padding: 11px 15px;
        }
        .card-single .card-header td.logo-cell {
            width: 48px;
            padding-right: 10px;
        }
        .card-single .card-header .logo-box {
            width: 40px;
            height: 40px;
            border-radius: 0;
            padding: 0;
        }
        .card-single .card-header .logo-box img {
            width: 40px;
            height: 40px;
        }
        .card-single .card-header .pondok {
            font-size: 13px;
        }
        .card-single .card-header .subtitle {
            font-size: 8.5px;
            margin-top: 3px;
        }
        .card-single .card-body {
            padding: 16px 15px;
        }
        .card-single .qr-col {
            width: 118px;
        }
        .card-single .qr-box {
            border-radius: 8px;
            padding: 5px;
        }
        .card-single .qr-box img {
            width: 104px;
            height: 104px;
        }
        .card-single .info-col {
            padding: 0 12px;
        }
        .card-single .name {
            font-size: 15px;
            margin-bottom: 6px;
        }
        .card-single .meta-row {
            font-size: 11px;
            margin: 4px 0;
        }
        .card-single .meta-label {
            font-size: 9.5px;
        }
        .card-single .badge {
            font-size: 9px;
            padding: 3px 9px;
            margin-top: 7px;
        }
        .card-single .photo-col {
            width: 90px;
        }
        .card-single .photo-frame {
            width: 82px;
            height: 102px;
            border-width: 2px;
            border-radius: 8px;
        }
        .card-single .photo-frame img {
            width: 82px;
            height: 102px;
        }
        .card-single .photo-fallback {
            width: 82px;
            height: 102px;
            line-height: 102px;
            font-size: 22px;
        }
        .card-single .card-footer {
            padding: 7px 12px;
            font-size: 9px;
        }
    </style>
</head>
<body>
    <div class="page-title">
        <table>
            <tr>
                @if(!empty($logoDataUri))
                    <td>
                        <img src="{{ $logoDataUri }}" alt="Logo">
                    </td>
                @endif
                <td style="text-align: left;">
                    <h1>{{ $namaPondok }}</h1>
                    <p>Kartu Identitas &amp; Presensi QR Code Santri</p>
                </td>
            </tr>
        </table>
    </div>

    @if(count($cards) === 1)
        @php $card = $cards[0]; @endphp
        <div class="single-wrapper">
            <div class="card card-single">
                <div class="card-header">
                    <table>
                        <tr>
                            @if(!empty($logoDataUri))
                                <td class="logo-cell">
                                    <div class="logo-box">
                                        <img src="{{ $logoDataUri }}" alt="Logo">
                                    </div>
                                </td>
                            @endif
                            <td class="title-cell">
                                <p class="pondok">{{ $namaPondok }}</p>
                                <p class="subtitle">Kartu Presensi Santri</p>
                            </td>
                        </tr>
                    </table>
                </div>
                <div class="card-body">
                    <table class="inner">
                        <tr>
                            <td class="qr-col">
                                <div class="qr-box">
                                    <img src="{{ $card['qr_image'] }}" alt="QR {{ $card['nis'] }}">
                                </div>
                            </td>
                            <td class="info-col">
                                <p class="name">{{ $card['nama_lengkap'] }}</p>
                                <p class="meta-row">
                                    <span class="meta-label">NIS:</span><br>
                                    <strong>{{ $card['nis'] }}</strong>
                                </p>
                                <p class="meta-row">
                                    <span class="meta-label">Kelas:</span><br>
                                    <strong>{{ $card['kelas'] }}</strong>
                                </p>
                                <span class="badge">{{ ucfirst($card['jenis_kelamin']) }}</span>
                            </td>
                            <td class="photo-col">
                                <div class="photo-frame">
                                    @if(!empty($card['foto_image']))
                                        <img src="{{ $card['foto_image'] }}" alt="Foto {{ $card['nama_lengkap'] }}">
                                    @else
                                        <div class="photo-fallback">{{ $card['initials'] ?? 'SN' }}</div>
                                    @endif
                                </div>
                            </td>
                        </tr>
                    </table>
                </div>
                <div class="card-footer">
                    Pindai QR Code ini untuk presensi sekolah &amp; kegiatan ibadah.
                </div>
            </div>
        </div>
    @else
        @php
            $chunks = collect($cards)->chunk(2);
        @endphp

        <table class="grid">
            @foreach($chunks as $pair)
                <tr>
                    @foreach($pair as $card)
                        <td class="card-cell">
                            <div class="card">
                                <div class="card-header">
                                    <table>
                                        <tr>
                                            @if(!empty($logoDataUri))
                                                <td class="logo-cell">
                                                    <div class="logo-box">
                                                        <img src="{{ $logoDataUri }}" alt="Logo">
                                                    </div>
                                                </td>
                                            @endif
                                            <td class="title-cell">
                                                <p class="pondok">{{ $namaPondok }}</p>
                                                <p class="subtitle">Kartu Presensi Santri</p>
                                            </td>
                                        </tr>
                                    </table>
                                </div>
                                <div class="card-body">
                                    <table class="inner">
                                        <tr>
                                            <td class="qr-col">
                                                <div class="qr-box">
                                                    <img src="{{ $card['qr_image'] }}" alt="QR {{ $card['nis'] }}">
                                                </div>
                                            </td>
                                            <td class="info-col">
                                                <p class="name">{{ $card['nama_lengkap'] }}</p>
                                                <p class="meta-row">
                                                    <span class="meta-label">NIS:</span><br>
                                                    <strong>{{ $card['nis'] }}</strong>
                                                </p>
                                                <p class="meta-row">
                                                    <span class="meta-label">Kelas:</span><br>
                                                    <strong>{{ $card['kelas'] }}</strong>
                                                </p>
                                                <span class="badge">{{ ucfirst($card['jenis_kelamin']) }}</span>
                                            </td>
                                            <td class="photo-col">
                                                <div class="photo-frame">
                                                    @if(!empty($card['foto_image']))
                                                        <img src="{{ $card['foto_image'] }}" alt="Foto {{ $card['nama_lengkap'] }}">
                                                    @else
                                                        <div class="photo-fallback">{{ $card['initials'] ?? 'SN' }}</div>
                                                    @endif
                                                </div>
                                            </td>
                                        </tr>
                                    </table>
                                </div>
                                <div class="card-footer">
                                    Pindai QR Code ini untuk presensi sekolah &amp; kegiatan ibadah.
                                </div>
                            </div>
                        </td>
                    @endforeach
                    @if($pair->count() === 1)
                        <td class="card-cell"></td>
                    @endif
                </tr>
            @endforeach
        </table>
    @endif
</body>
</html>
