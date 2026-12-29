<!doctype html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Rekap Riwayat Kehadiran Santri per Semester</title>
    <style>
        @page { margin: 14mm 12mm; }
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 9px;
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
            margin-bottom: 14px;
        }
        .doc-title {
            text-align: center;
            font-size: 11.5pt;
            font-weight: bold;
            color: #0f172a;
            margin: 2px 0 12px;
            letter-spacing: 0.4px;
        }
        .meta-table {
            border-collapse: collapse;
            margin-bottom: 12px;
            font-size: 8.5pt;
        }
        .meta-table td {
            border: none;
            padding: 2px 6px 2px 0;
            vertical-align: top;
        }
        .meta-label {
            width: 110px;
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
            margin-bottom: 14px;
        }
        table.data-table th {
            background: #ecfdf5;
            color: #064e3b;
            border: 0.8px solid #065f46;
            padding: 6px 5px;
            font-size: 8pt;
            font-weight: bold;
            text-align: center;
        }
        table.data-table td {
            border: 0.6px solid #94a3b8;
            padding: 6px 5px;
            font-size: 8pt;
            text-align: center;
            vertical-align: middle;
        }
        table.data-table tr:nth-child(even) td {
            background: #f8fafc;
        }
        .badge-aktif {
            display: inline-block;
            padding: 2px 6px;
            background: #d1fae5;
            color: #065f46;
            font-weight: bold;
            border-radius: 3px;
            font-size: 7.5pt;
        }
        .badge-nonaktif {
            display: inline-block;
            padding: 2px 6px;
            background: #f1f5f9;
            color: #475569;
            font-weight: bold;
            border-radius: 3px;
            font-size: 7.5pt;
        }
        .note-box {
            font-size: 7.5pt;
            color: #475569;
            margin-bottom: 24px;
            line-height: 1.45;
        }
        .sign-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 12px;
        }
        .sign-table td {
            border: none;
            width: 50%;
            vertical-align: top;
            font-size: 8.5pt;
        }
        .sign-space {
            height: 52px;
        }
        .sign-name {
            font-weight: bold;
            text-decoration: underline;
        }
    </style>
</head>
<body>
    <table class="kop-table">
        <tr>
            @if(!empty($logoDataUri))
                <td class="kop-logo">
                    <img src="{{ $logoDataUri }}" alt="Logo">
                </td>
            @endif
            <td class="kop-text">
                <p class="kop-sub">SISTEM INFORMASI PRESENSI</p>
                <p class="kop-main">{{ strtoupper($namaPondok) }}</p>
            </td>
        </tr>
    </table>

    <div class="address-box">
        {{ $alamatPondok }}
    </div>

    <div class="doc-title">REKAP RIWAYAT KEHADIRAN SANTRI PER SEMESTER</div>

    <table class="meta-table">
        <tr>
            <td class="meta-label">Nama Lengkap</td>
            <td class="meta-sep">:</td>
            <td class="meta-val">{{ $santri['nama_lengkap'] }}</td>
        </tr>
        <tr>
            <td class="meta-label">NIS</td>
            <td class="meta-sep">:</td>
            <td class="meta-val">{{ $santri['nis'] }}</td>
        </tr>
        <tr>
            <td class="meta-label">Kelas</td>
            <td class="meta-sep">:</td>
            <td class="meta-val">{{ $santri['kelas'] }}</td>
        </tr>
        <tr>
            <td class="meta-label">Status Santri</td>
            <td class="meta-sep">:</td>
            <td class="meta-val">{{ $santri['status_aktif'] ? 'AKTIF' : 'NONAKTIF' }}</td>
        </tr>
        <tr>
            <td class="meta-label">Tanggal Cetak</td>
            <td class="meta-sep">:</td>
            <td class="meta-val">{{ $printedAt }}</td>
        </tr>
    </table>

    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 24px;">#</th>
                <th>Semester</th>
                <th style="width: 58px;">Status</th>
                <th>Pertemuan Kelas</th>
                <th style="width: 52px;">% Kelas</th>
                <th style="width: 78px;">Sholat Dhuha</th>
                <th style="width: 78px;">Sholat Dzuhur</th>
                <th style="width: 54px;">% Ibadah</th>
            </tr>
        </thead>
        <tbody>
            @forelse($rows as $idx => $row)
                @php
                    $hasKelas = $row['kelas']['total_pertemuan'] > 0;
                    $kelasHadir = $row['kelas']['hadir'] + $row['kelas']['terlambat'];
                    $hasDhuha = $row['ibadah']['dhuha_total'] > 0;
                    $hasDzuhur = $row['ibadah']['dzuhur_total'] > 0;
                    $hasIbadah = $hasDhuha || $hasDzuhur;
                @endphp
                <tr>
                    <td>{{ $idx + 1 }}</td>
                    <td style="text-align: left; font-weight: bold;">
                        {{ $row['semester_label'] }}
                        @if($row['is_active'])
                            <span style="font-weight: normal; color: #047857;">(Aktif)</span>
                        @endif
                    </td>
                    <td>
                        <span class="{{ $row['status_santri'] === 'AKTIF' ? 'badge-aktif' : 'badge-nonaktif' }}">
                            {{ $row['status_santri'] }}
                        </span>
                    </td>
                    <td>
                        @if($hasKelas)
                            <strong>{{ $kelasHadir }} / {{ $row['kelas']['total_pertemuan'] }} hadir</strong>
                            <br>
                            <span style="font-size: 7pt; color: #475569;">
                                (H:{{ $row['kelas']['hadir'] }} T:{{ $row['kelas']['terlambat'] }} S:{{ $row['kelas']['sakit'] }} I:{{ $row['kelas']['izin'] }} A:{{ $row['kelas']['alfa'] }})
                            </span>
                        @else
                            <span style="color: #94a3b8; font-style: italic;">Belum ada</span>
                        @endif
                    </td>
                    <td style="font-weight: bold;">{{ $hasKelas ? number_format($row['kelas']['persentase'], 1).'%' : '-' }}</td>
                    <td>{{ $hasDhuha ? $row['ibadah']['dhuha_hadir'].' / '.$row['ibadah']['dhuha_total'].' hadir' : 'Belum ada' }}</td>
                    <td>{{ $hasDzuhur ? $row['ibadah']['dzuhur_hadir'].' / '.$row['ibadah']['dzuhur_total'].' hadir' : 'Belum ada' }}</td>
                    <td style="font-weight: bold;">{{ $hasIbadah ? number_format($row['ibadah']['persentase'], 1).'%' : '-' }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="8" style="padding: 16px; color: #64748b;">Belum ada data semester yang tercatat.</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <div class="note-box">
        <strong>Keterangan:</strong><br>
        • H = Hadir, T = Terlambat, S = Sakit, I = Izin, A = Alfa.<br>
        • Rekap <strong>Pertemuan Kelas</strong> dan <strong>Sholat Dhuha / Dzuhur</strong> dihitung secara terpisah sesuai catatan presensi masing-masing.<br>
        • Dokumen ini dicetak otomatis oleh Sistem Informasi Presensi {{ $namaPondok }}.
    </div>

    <table class="sign-table">
        <tr>
            <td></td>
            <td style="text-align: center;">
                Makassar, {{ $tanggalCetakIndo }}<br>
                Mengetahui,<br>
                Kepala Sekolah
                <div class="sign-space"></div>
                <span class="sign-name">{{ $kepsekName }}</span>
            </td>
        </tr>
    </table>
</body>
</html>
