import { useCallback, useEffect, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  Clock,
  GraduationCap,
  MoonStar,
  RefreshCw,
  School,
  Sun,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { StatCard } from '../../components/ui/StatCard'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import { extractApiErrorMessage } from '../../services/api'
import { fetchAdminDashboard } from '../../services/dashboardService'
import type { AdminDashboardDataV3 } from '../../types/domain'

export function AdminDashboardPage() {
  const [days, setDays] = useState<7 | 30>(7)
  const [data, setData] = useState<AdminDashboardDataV3 | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadData = useCallback(async (rangeDays: 7 | 30) => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetchAdminDashboard(rangeDays)
      setData(response)
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Gagal memuat dashboard admin.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData(days)
  }, [days, loadData])

  return (
    <DashboardLayout
      title="Dashboard Administrator"
      subtitle="Statistik santri, guru, kehadiran harian, dan kegiatan ibadah dari database MySQL"
    >
      <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:justify-between">
        <div className="grid grid-cols-2 rounded-xl border border-slate-200 bg-white p-1 shadow-sm sm:inline-flex">
          {([7, 30] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setDays(option)}
              className={`rounded-lg px-2 py-1.5 text-center text-[11px] font-semibold transition sm:px-3.5 sm:text-xs ${
                days === option
                  ? 'bg-pondok-800 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {option} Hari Terakhir
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void loadData(days)}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 sm:gap-2 sm:px-4"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Segarkan Data</span>
          <span className="sm:hidden">Segarkan</span>
        </button>
      </div>

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 text-rose-600" />
            <div>
              <h2 className="text-sm font-semibold text-rose-900">Gagal Memuat Dashboard</h2>
              <p className="mt-1 text-sm text-rose-700">{error}</p>
            </div>
          </div>
        </div>
      ) : data ? (
        <div className="space-y-6">
          {/* Master stats */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Santri Putra"
              value={data.stats.total_santri_putra}
              subtext={`Dari ${data.stats.total_santri} santri aktif`}
              icon={GraduationCap}
              tone="emerald"
            />
            <StatCard
              label="Total Santri Putri"
              value={data.stats.total_santri_putri}
              subtext={`Dari ${data.stats.total_santri} santri aktif`}
              icon={GraduationCap}
              tone="teal"
            />
            <StatCard
              label="Total Guru Aktif"
              value={data.stats.total_guru}
              subtext="Terdaftar pada master guru"
              icon={Users}
              tone="sky"
            />
            <StatCard
              label="Total Kelas Aktif"
              value={data.stats.total_kelas}
              subtext={`${data.summary.total_users} total akun pengguna`}
              icon={School}
              tone="slate"
            />
          </section>

          {/* Today attendance */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Hadir Hari Ini"
              value={data.today.hadir}
              subtext={`Tanggal ${data.reference_date}`}
              icon={UserCheck}
              tone="emerald"
            />
            <StatCard
              label="Terlambat Hari Ini"
              value={data.today.terlambat}
              subtext="Melewati batas jam masuk"
              icon={Clock}
              tone="amber"
            />
            <StatCard
              label="Izin & Sakit"
              value={data.today.izin + data.today.sakit + data.today.izin_pulang}
              subtext={`Izin ${data.today.izin} · Sakit ${data.today.sakit} · Pulang ${data.today.izin_pulang}`}
              icon={AlertTriangle}
              tone="sky"
            />
            <StatCard
              label="Alfa Hari Ini"
              value={data.today.alfa}
              subtext={`${data.today.total_tercatat} catatan absensi hari ini`}
              icon={UserX}
              tone="rose"
            />
          </section>

          {/* Worship cards */}
          <section className="grid gap-4 md:grid-cols-2">
            {[
              {
                title: 'Sholat Dhuha Hari Ini',
                icon: Sun,
                stats: data.ibadah_today.dhuha,
                barClass: 'bg-pondok-600',
                badgeClass: 'bg-emerald-50 text-pondok-800',
              },
              {
                title: 'Sholat Dzuhur Hari Ini',
                icon: MoonStar,
                stats: data.ibadah_today.dzuhur,
                barClass: 'bg-teal-600',
                badgeClass: 'bg-teal-50 text-teal-800',
              },
            ].map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.badgeClass}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{item.title}</p>
                        <p className="text-xs text-slate-500">
                          Hadir {item.stats.hadir} · Tidak hadir {item.stats.tidak_hadir} (total {item.stats.total})
                        </p>
                      </div>
                    </div>
                    <span className="text-xl font-bold text-slate-900">
                      {item.stats.persentase}%
                    </span>
                  </div>
                  <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${item.barClass}`}
                      style={{ width: `${Math.min(100, item.stats.persentase)}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </section>

          {/* Charts */}
          <section className="grid gap-6 xl:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900">
                Grafik Kehadiran Santri ({days} Hari Terakhir)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Perbandingan hadir, terlambat, izin/sakit, dan alfa.
              </p>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.chart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Area type="monotone" dataKey="hadir" name="Hadir" stroke="#059669" fill="#d1fae5" strokeWidth={2} />
                    <Area type="monotone" dataKey="terlambat" name="Terlambat" stroke="#d97706" fill="#fef3c7" strokeWidth={2} />
                    <Area type="monotone" dataKey="alfa" name="Alfa" stroke="#e11d48" fill="#ffe4e6" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900">
                Tren Kehadiran Sholat Dhuha &amp; Dzuhur ({days} Hari)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Data terpisah dari presensi masuk dan pulang sekolah.
              </p>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.chart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="dhuha_hadir" name="Sholat Dhuha" fill="#047857" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="dzuhur_hadir" name="Sholat Dzuhur" fill="#0d9488" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </DashboardLayout>
  )
}
