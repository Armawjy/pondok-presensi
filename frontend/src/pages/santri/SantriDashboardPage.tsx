import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  FileText,
  History,
  MoonStar,
  QrCode,
  RefreshCw,
  Sun,
  UserX,
} from 'lucide-react'
import { StatCard } from '../../components/ui/StatCard'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import { extractApiErrorMessage } from '../../services/api'
import { fetchSantriDashboard } from '../../services/dashboardService'
import type { SantriDashboardData } from '../../types/domain'

export function SantriDashboardPage() {
  const [data, setData] = useState<SantriDashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetchSantriDashboard()
      setData(response)
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Gagal memuat dashboard santri.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  return (
    <DashboardLayout
      title="Dashboard Santri"
      subtitle="Ringkasan kehadiran hari ini, bulanan, dan status kegiatan ibadah Anda"
    >
      <div className="mb-5 flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-500">
          {data?.profile
            ? `NIS ${data.profile.nis} · Kelas ${data.profile.kelas} · Wali Kelas ${data.profile.wali_kelas}`
            : 'Memuat profil...'}
        </p>
        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 sm:px-4 sm:py-2"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Segarkan</span>
        </button>
      </div>

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-white p-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 text-rose-600" />
            <p className="text-sm text-rose-800">{error}</p>
          </div>
        </div>
      ) : data ? (
        !data.linked ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
            Akun Anda belum terhubung ke data santri. Hubungi administrator pondok.
          </div>
        ) : (
          <div className="space-y-6">
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Hadir Bulan Ini"
                value={data.ringkasan_bulan_ini.hadir + data.ringkasan_bulan_ini.terlambat}
                subtext={`Termasuk ${data.ringkasan_bulan_ini.terlambat} terlambat`}
                icon={CheckCircle2}
                tone="emerald"
              />
              <StatCard
                label="Sakit Bulan Ini"
                value={data.ringkasan_bulan_ini.sakit}
                subtext={`Periode ${data.bulan}`}
                icon={AlertTriangle}
                tone="amber"
              />
              <StatCard
                label="Izin Bulan Ini"
                value={data.ringkasan_bulan_ini.izin + data.ringkasan_bulan_ini.izin_pulang}
                subtext={`Pulang: ${data.ringkasan_bulan_ini.izin_pulang}`}
                icon={CalendarClock}
                tone="sky"
              />
              <StatCard
                label="Alfa Bulan Ini"
                value={data.ringkasan_bulan_ini.alfa}
                subtext={`Hari ini: ${data.absensi_hari_ini?.status ?? 'belum tercatat'}`}
                icon={UserX}
                tone="rose"
              />
            </section>

            <section className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                      <Sun className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">Sholat Dhuha Hari Ini</p>
                      <p className="text-xs text-slate-500">
                        {data.ibadah_hari_ini.dhuha?.waktu_presensi
                          ? `Presensi pukul ${data.ibadah_hari_ini.dhuha.waktu_presensi}`
                          : 'Belum tercatat hari ini'}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={data.ibadah_hari_ini.dhuha?.status ?? 'nonaktif'} label={data.ibadah_hari_ini.dhuha?.status ?? 'Belum'} />
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                      <MoonStar className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">Sholat Dzuhur Hari Ini</p>
                      <p className="text-xs text-slate-500">
                        {data.ibadah_hari_ini.dzuhur?.waktu_presensi
                          ? `Presensi pukul ${data.ibadah_hari_ini.dzuhur.waktu_presensi}`
                          : 'Belum tercatat hari ini'}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={data.ibadah_hari_ini.dzuhur?.status ?? 'nonaktif'} label={data.ibadah_hari_ini.dzuhur?.status ?? 'Belum'} />
                </div>
              </div>
            </section>

            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <Link
                to="/santri/kartu-qr"
                className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-sm transition hover:border-pondok-500"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pondok-800 text-white">
                  <QrCode className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-pondok-950">Kartu QR</p>
                  <p className="text-[11px] text-pondok-900/75">QR presensi digital</p>
                </div>
              </Link>
              <Link
                to="/santri/jadwal"
                className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-pondok-500"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-pondok-700">
                  <CalendarDays className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">Jadwal</p>
                  <p className="text-[11px] text-slate-500">Pelajaran kelas</p>
                </div>
              </Link>
              <Link
                to="/santri/riwayat-kehadiran"
                className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-pondok-500"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <History className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">Kehadiran</p>
                  <p className="text-[11px] text-slate-500">Rekap bulanan</p>
                </div>
              </Link>
              <Link
                to="/santri/ibadah"
                className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-pondok-500"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                  <CalendarClock className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">Ibadah</p>
                  <p className="text-[11px] text-slate-500">Dhuha &amp; Dzuhur</p>
                </div>
              </Link>
              <Link
                to="/santri/izin"
                className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-pondok-500"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">Izin</p>
                  <p className="text-[11px] text-slate-500">Sakit &amp; pulang</p>
                </div>
              </Link>
            </section>
          </div>
        )
      ) : null}
    </DashboardLayout>
  )
}
