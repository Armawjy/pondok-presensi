import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  BookOpenCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  GraduationCap,
  MoonStar,
  RefreshCw,
  Sun,
  Users,
  UserX,
} from 'lucide-react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { EmptyState } from '../../components/ui/EmptyState'
import { StatCard } from '../../components/ui/StatCard'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import { extractApiErrorMessage } from '../../services/api'
import { fetchKepsekDashboard } from '../../services/dashboardService'
import type { KepsekDashboardData } from '../../types/domain'

function formatDurasi(menit: number): string {
  if (menit <= 0) return '-'
  if (menit < 60) return `${menit} menit`
  const jam = Math.floor(menit / 60)
  const sisa = menit % 60
  return sisa > 0 ? `${jam} jam ${sisa} menit` : `${jam} jam`
}

function renderKelas(kelas: string) {
  if (!kelas || kelas === '-') {
    return <span className="text-xs italic text-slate-400">Belum ada kelas</span>
  }
  return (
    <span className="inline-flex whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
      {kelas}
    </span>
  )
}

const CARD_PER_PAGE = 5

function CardMiniPagination({
  total,
  page,
  perPage = CARD_PER_PAGE,
  onChange,
}: {
  total: number
  page: number
  perPage?: number
  onChange: (next: number) => void
}) {
  if (total <= perPage) return null
  const lastPage = Math.max(1, Math.ceil(total / perPage))
  const safePage = Math.min(page, lastPage)
  const from = (safePage - 1) * perPage + 1
  const to = Math.min(safePage * perPage, total)

  return (
    <div className="mt-auto flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-5 py-2.5 text-[11px] text-slate-500">
      <span>
        Menampilkan <strong className="text-slate-700">{from}–{to}</strong> dari{' '}
        <strong className="text-slate-700">{total}</strong>
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onChange(safePage - 1)}
          aria-label="Halaman sebelumnya"
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <span className="px-2 font-semibold text-slate-700">
          {safePage}/{lastPage}
        </span>
        <button
          type="button"
          disabled={safePage >= lastPage}
          onClick={() => onChange(safePage + 1)}
          aria-label="Halaman berikutnya"
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}

export function KepsekDashboardPage() {
  const [gender, setGender] = useState<'semua' | 'putra' | 'putri'>('semua')
  const [data, setData] = useState<KepsekDashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [guruPage, setGuruPage] = useState(1)
  const [alfaPage, setAlfaPage] = useState(1)
  const [telatPage, setTelatPage] = useState(1)
  const [ibadahPage, setIbadahPage] = useState(1)
  const [jadwalPage, setJadwalPage] = useState(1)
  const [pertemuanPage, setPertemuanPage] = useState(1)

  const loadData = useCallback(async (selectedGender: 'semua' | 'putra' | 'putri') => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetchKepsekDashboard(selectedGender, 14)
      setData(response)
      setGuruPage(1)
      setAlfaPage(1)
      setTelatPage(1)
      setIbadahPage(1)
      setJadwalPage(1)
      setPertemuanPage(1)
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Gagal memuat dashboard kepala sekolah.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData(gender)
  }, [gender, loadData])

  return (
    <DashboardLayout
      title="Dashboard Eksekutif Kepala Sekolah"
      subtitle="Monitoring persentase kehadiran guru, santri, dan ibadah (mode hanya baca)"
    >
      <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:justify-between">
        <div className="grid grid-cols-3 rounded-xl border border-slate-200 bg-white p-1 shadow-sm sm:inline-flex">
          {([
            { value: 'semua', label: 'Semua Santri', shortLabel: 'Semua' },
            { value: 'putra', label: 'Putra', shortLabel: 'Putra' },
            { value: 'putri', label: 'Putri', shortLabel: 'Putri' },
          ] as const).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setGender(opt.value)}
              className={`rounded-lg px-2 py-1.5 text-center text-[11px] font-semibold transition sm:px-3.5 sm:text-xs ${
                gender === opt.value
                  ? 'bg-pondok-800 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span className="sm:hidden">{opt.shortLabel}</span>
              <span className="hidden sm:inline">{opt.label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void loadData(gender)}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 sm:px-4"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Segarkan</span>
        </button>
      </div>

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
        <div className="space-y-6">
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Kehadiran Guru"
              value={`${data.persentase.kehadiran_guru}%`}
              subtext={`${data.izin_guru_menunggu} izin menunggu persetujuan`}
              icon={Users}
              tone="emerald"
            />
            <StatCard
              label="Kehadiran Santri"
              value={`${data.persentase.kehadiran_santri}%`}
              subtext={`Filter: ${gender} (14 hari terakhir)`}
              icon={GraduationCap}
              tone="teal"
            />
            <StatCard
              label="Sholat Dhuha"
              value={`${data.persentase.sholat_dhuha}%`}
              subtext={`${data.range.start} s/d ${data.range.end}`}
              icon={Sun}
              tone="amber"
            />
            <StatCard
              label="Sholat Dzuhur"
              value={`${data.persentase.sholat_dzuhur}%`}
              subtext={`${data.range.start} s/d ${data.range.end}`}
              icon={MoonStar}
              tone="sky"
            />
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900">
              Grafik Persentase Kehadiran (14 Hari Terakhir)
            </h3>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.chart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="santri_pct" name="Santri (%)" stroke="#059669" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="guru_pct" name="Guru (%)" stroke="#0284c7" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="dhuha_pct" name="Sholat Dhuha (%)" stroke="#d97706" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="dzuhur_pct" name="Sholat Dzuhur (%)" stroke="#0d9488" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            {/* Guru terlambat */}
            <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                    <Clock className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">Daftar Guru Terlambat</h3>
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                        {data.lists.guru_terlambat.length}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Akumulasi keterlambatan absen masuk guru · 14 hari terakhir
                    </p>
                  </div>
                </div>
                <Link
                  to="/kepsek/laporan"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-pondok-700 transition hover:bg-emerald-50"
                >
                  <span>Detail</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {data.lists.guru_terlambat.length === 0 ? (
                <EmptyState title="Tidak ada data keterlambatan guru" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                      <tr>
                        <th className="w-10 px-4 py-2.5 text-center">No</th>
                        <th className="px-3 py-2.5">Nama Guru</th>
                        <th className="px-3 py-2.5 text-center">Jumlah</th>
                        <th className="px-4 py-2.5 text-right">Total Keterlambatan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.lists.guru_terlambat
                        .slice((guruPage - 1) * CARD_PER_PAGE, guruPage * CARD_PER_PAGE)
                        .map((g, i) => (
                          <tr key={g.guru_id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 text-center font-medium text-slate-400">
                              {(guruPage - 1) * CARD_PER_PAGE + i + 1}
                            </td>
                            <td className="px-3 py-3">
                              <p className="font-semibold text-slate-900">{g.nama}</p>
                              <p className="font-mono text-[11px] text-slate-500">NIP {g.nip}</p>
                            </td>
                            <td className="px-3 py-3 text-center">
                              <span className="inline-flex whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                                {g.jumlah_terlambat} kali
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-slate-700">
                              {formatDurasi(g.total_menit)}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                  <CardMiniPagination
                    total={data.lists.guru_terlambat.length}
                    page={guruPage}
                    onChange={setGuruPage}
                  />
                </div>
              )}
            </div>

            {/* Santri sering alfa */}
            <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
                    <UserX className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">Santri Sering Alfa</h3>
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                        {data.lists.santri_sering_alfa.length}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Santri tidak hadir tanpa keterangan · 14 hari terakhir
                    </p>
                  </div>
                </div>
                <Link
                  to="/kepsek/laporan"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-pondok-700 transition hover:bg-emerald-50"
                >
                  <span>Detail</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {data.lists.santri_sering_alfa.length === 0 ? (
                <EmptyState title="Tidak ada santri alfa pada periode ini" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                      <tr>
                        <th className="w-10 px-4 py-2.5 text-center">No</th>
                        <th className="px-3 py-2.5">Nama Santri</th>
                        <th className="px-3 py-2.5">Kelas</th>
                        <th className="px-4 py-2.5 text-center">Jumlah Alfa</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.lists.santri_sering_alfa
                        .slice((alfaPage - 1) * CARD_PER_PAGE, alfaPage * CARD_PER_PAGE)
                        .map((s, i) => (
                          <tr key={s.santri_id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 text-center font-medium text-slate-400">
                              {(alfaPage - 1) * CARD_PER_PAGE + i + 1}
                            </td>
                            <td className="px-3 py-3">
                              <p className="font-semibold text-slate-900">{s.nama}</p>
                              <p className="font-mono text-[11px] text-slate-500">NIS {s.nis}</p>
                            </td>
                            <td className="px-3 py-3">{renderKelas(s.kelas)}</td>
                            <td className="px-4 py-3 text-center">
                              <span className="inline-flex whitespace-nowrap rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                                {s.total_alfa} kali
                              </span>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                  <CardMiniPagination
                    total={data.lists.santri_sering_alfa.length}
                    page={alfaPage}
                    onChange={setAlfaPage}
                  />
                </div>
              )}
            </div>

            {/* Santri sering terlambat */}
            <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                    <GraduationCap className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">Santri Sering Terlambat</h3>
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                        {data.lists.santri_sering_terlambat.length}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Santri terlambat masuk sekolah · 14 hari terakhir
                    </p>
                  </div>
                </div>
                <Link
                  to="/kepsek/laporan"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-pondok-700 transition hover:bg-emerald-50"
                >
                  <span>Detail</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {data.lists.santri_sering_terlambat.length === 0 ? (
                <EmptyState title="Tidak ada santri terlambat" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                      <tr>
                        <th className="w-10 px-4 py-2.5 text-center">No</th>
                        <th className="px-3 py-2.5">Nama Santri</th>
                        <th className="px-3 py-2.5">Kelas</th>
                        <th className="px-3 py-2.5 text-center">Jumlah</th>
                        <th className="px-4 py-2.5 text-right">Total Keterlambatan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.lists.santri_sering_terlambat
                        .slice((telatPage - 1) * CARD_PER_PAGE, telatPage * CARD_PER_PAGE)
                        .map((s, i) => (
                          <tr key={s.santri_id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 text-center font-medium text-slate-400">
                              {(telatPage - 1) * CARD_PER_PAGE + i + 1}
                            </td>
                            <td className="px-3 py-3">
                              <p className="font-semibold text-slate-900">{s.nama}</p>
                              <p className="font-mono text-[11px] text-slate-500">NIS {s.nis}</p>
                            </td>
                            <td className="px-3 py-3">{renderKelas(s.kelas)}</td>
                            <td className="px-3 py-3 text-center">
                              <span className="inline-flex whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                                {s.total_terlambat} kali
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-slate-700">
                              {formatDurasi(s.total_menit)}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                  <CardMiniPagination
                    total={data.lists.santri_sering_terlambat.length}
                    page={telatPage}
                    onChange={setTelatPage}
                  />
                </div>
              )}
            </div>

            {/* Santri tidak mengikuti ibadah */}
            <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                    <MoonStar className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">Santri Tidak Mengikuti Ibadah</h3>
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                        {data.lists.santri_tidak_ibadah.length}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Ketidakhadiran Sholat Dhuha &amp; Dzuhur · 14 hari terakhir
                    </p>
                  </div>
                </div>
                <Link
                  to="/kepsek/laporan"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-pondok-700 transition hover:bg-emerald-50"
                >
                  <span>Detail</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {data.lists.santri_tidak_ibadah.length === 0 ? (
                <EmptyState title="Seluruh santri mengikuti ibadah" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                      <tr>
                        <th className="w-10 px-4 py-2.5 text-center">No</th>
                        <th className="px-3 py-2.5">Nama Santri</th>
                        <th className="px-3 py-2.5">Kelas</th>
                        <th className="px-2.5 py-2.5 text-center">Dhuha</th>
                        <th className="px-2.5 py-2.5 text-center">Dzuhur</th>
                        <th className="px-4 py-2.5 text-center">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.lists.santri_tidak_ibadah
                        .slice((ibadahPage - 1) * CARD_PER_PAGE, ibadahPage * CARD_PER_PAGE)
                        .map((s, i) => (
                          <tr key={s.santri_id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 text-center font-medium text-slate-400">
                              {(ibadahPage - 1) * CARD_PER_PAGE + i + 1}
                            </td>
                            <td className="px-3 py-3">
                              <p className="font-semibold text-slate-900">{s.nama}</p>
                              <p className="font-mono text-[11px] text-slate-500">NIS {s.nis}</p>
                            </td>
                            <td className="px-3 py-3">{renderKelas(s.kelas)}</td>
                            <td className="whitespace-nowrap px-2.5 py-3 text-center text-slate-600">
                              {s.dhuha_absen} kali
                            </td>
                            <td className="whitespace-nowrap px-2.5 py-3 text-center text-slate-600">
                              {s.dzuhur_absen} kali
                            </td>
                            <td className="px-4 py-3 text-center">
                              <span className="inline-flex whitespace-nowrap rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                                {s.total_tidak_hadir} kali
                              </span>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                  <CardMiniPagination
                    total={data.lists.santri_tidak_ibadah.length}
                    page={ibadahPage}
                    onChange={setIbadahPage}
                  />
                </div>
              )}
            </div>
          </section>

          {/* Informasi Jadwal & Pertemuan Kelas (Semester Aktif) */}
          {data.pertemuan && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pondok-800 text-white">
                    <BookOpenCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-bold text-pondok-950">
                        Informasi Jadwal &amp; Pertemuan Kelas
                      </h2>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-pondok-800 ring-1 ring-emerald-200">
                        {data.pertemuan.semester_label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-pondok-900/80">
                      Total: <strong>{data.pertemuan.total_pertemuan}</strong> pertemuan dari{' '}
                      <strong>{data.pertemuan.total_jadwal}</strong> jadwal · Progres rata-rata:{' '}
                      <strong>{data.pertemuan.rata_rata_progres}%</strong> · Kehadiran kelas:{' '}
                      <strong>{data.pertemuan.rata_rata_kehadiran}%</strong>
                    </p>
                  </div>
                </div>
                <Link
                  to="/kepsek/pertemuan"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-pondok-800 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-pondok-900"
                >
                  <span>Lihat Semua</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid gap-6 xl:grid-cols-2">
                {/* Tabel Jadwal & Progres Mengajar Guru */}
                <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-pondok-700">
                        <BookOpenCheck className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">
                            Jadwal &amp; Progres Mengajar Guru
                          </h3>
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-pondok-800">
                            {data.pertemuan.jadwal_list.length}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Daftar jadwal aktif &amp; realisasi pertemuan per semester
                        </p>
                      </div>
                    </div>
                    <Link
                      to="/kepsek/pertemuan"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-pondok-700 transition hover:bg-emerald-50"
                    >
                      <span>Detail</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {data.pertemuan.jadwal_list.length === 0 ? (
                    <EmptyState title="Belum ada jadwal pelajaran aktif pada semester ini" />
                  ) : (
                    <>
                      <div className="p-4">
                        <div className="overflow-hidden rounded-xl border border-slate-200">
                          <div className="no-scrollbar overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead className="border-b border-emerald-200/80 bg-emerald-50/90 text-[11px] font-bold text-pondok-950">
                                <tr className="divide-x divide-emerald-200/50">
                                  <th className="w-9 px-2.5 py-2.5 text-center">#</th>
                                  <th className="px-3 py-2.5">Hari &amp; Jam</th>
                                  <th className="px-3 py-2.5">Mata Pelajaran</th>
                                  <th className="px-3 py-2.5">Kelas</th>
                                  <th className="px-3 py-2.5">Guru &amp; HP</th>
                                  <th className="min-w-[108px] px-3 py-2.5">Progres</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {data.pertemuan.jadwal_list
                                  .slice((jadwalPage - 1) * CARD_PER_PAGE, jadwalPage * CARD_PER_PAGE)
                                  .map((j, i) => (
                                    <tr
                                      key={j.jadwal_id}
                                      className="divide-x divide-slate-100 transition hover:bg-emerald-50/30"
                                    >
                                      <td className="px-2.5 py-2.5 text-center font-medium text-slate-400">
                                        {(jadwalPage - 1) * CARD_PER_PAGE + i + 1}
                                      </td>
                                      <td className="whitespace-nowrap px-3 py-2.5">
                                        <p className="font-semibold text-pondok-900">{j.hari_label}</p>
                                        <p className="font-mono text-[11px] text-slate-500">{j.jam}</p>
                                      </td>
                                      <td className="px-3 py-2.5">
                                        <p className="font-semibold text-slate-900">{j.mata_pelajaran}</p>
                                        <p className="font-mono text-[10px] text-slate-400">{j.kode_mapel}</p>
                                      </td>
                                      <td className="whitespace-nowrap px-3 py-2.5">
                                        {renderKelas(j.kelas)}
                                      </td>
                                      <td className="px-3 py-2.5">
                                        <p className="font-medium text-slate-800">{j.guru}</p>
                                        <p className="font-mono text-[10px] text-slate-500">
                                          {j.guru_no_hp || '-'}
                                        </p>
                                      </td>
                                      <td className="whitespace-nowrap px-3 py-2.5">
                                        <div className="flex items-center justify-between gap-2 text-[11px]">
                                          <span className="font-bold text-slate-800">
                                            {j.terlaksana}/{j.target_pertemuan}
                                          </span>
                                          <span className="font-semibold text-pondok-700">
                                            {j.progres_persen}%
                                          </span>
                                        </div>
                                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                          <div
                                            className="h-full rounded-full bg-pondok-600 transition-all"
                                            style={{
                                              width: `${Math.min(100, Math.max(0, j.progres_persen))}%`,
                                            }}
                                          />
                                        </div>
                                      </td>
                                    </tr>
                                  ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                      <CardMiniPagination
                        total={data.pertemuan.jadwal_list.length}
                        page={jadwalPage}
                        onChange={setJadwalPage}
                      />
                    </>
                  )}
                </div>

                {/* Tabel Jurnal Pertemuan Terbaru */}
                <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-pondok-700">
                        <ClipboardList className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">
                            Jurnal Pertemuan Terbaru
                          </h3>
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-pondok-800">
                            {data.pertemuan.pertemuan_terbaru.length}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Materi ajar &amp; rekap kehadiran santri tiap pertemuan
                        </p>
                      </div>
                    </div>
                    <Link
                      to="/kepsek/pertemuan"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-pondok-700 transition hover:bg-emerald-50"
                    >
                      <span>Detail</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {data.pertemuan.pertemuan_terbaru.length === 0 ? (
                    <EmptyState title="Belum ada pertemuan yang dilaksanakan guru pada semester ini" />
                  ) : (
                    <>
                      <div className="p-4">
                        <div className="overflow-hidden rounded-xl border border-slate-200">
                          <div className="no-scrollbar overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead className="border-b border-emerald-200/80 bg-emerald-50/90 text-[11px] font-bold text-pondok-950">
                                <tr className="divide-x divide-emerald-200/50">
                                  <th className="px-3 py-2.5">Tanggal</th>
                                  <th className="px-2.5 py-2.5">Pert.</th>
                                  <th className="px-3 py-2.5">Mapel &amp; Kelas</th>
                                  <th className="px-3 py-2.5">Guru</th>
                                  <th className="px-3 py-2.5">Materi</th>
                                  <th className="px-3 py-2.5">Kehadiran</th>
                                  <th className="px-3 py-2.5 text-center">Status</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {data.pertemuan.pertemuan_terbaru
                                  .slice(
                                    (pertemuanPage - 1) * CARD_PER_PAGE,
                                    pertemuanPage * CARD_PER_PAGE,
                                  )
                                  .map((p) => (
                                    <tr
                                      key={p.id}
                                      className="divide-x divide-slate-100 transition hover:bg-emerald-50/30"
                                    >
                                      <td className="whitespace-nowrap px-3 py-2.5 font-medium text-slate-900">
                                        {p.tanggal}
                                      </td>
                                      <td className="whitespace-nowrap px-2.5 py-2.5 font-bold text-pondok-800">
                                        Ke-{p.pertemuan_ke}/{p.target_pertemuan}
                                      </td>
                                      <td className="px-3 py-2.5">
                                        <p className="font-semibold text-slate-900">
                                          {p.mata_pelajaran}
                                        </p>
                                        <p className="text-[10px] text-slate-500">{p.kelas}</p>
                                      </td>
                                      <td className="px-3 py-2.5 text-slate-700">{p.guru}</td>
                                      <td
                                        className="max-w-[140px] truncate px-3 py-2.5 text-slate-600"
                                        title={p.materi}
                                      >
                                        {p.materi}
                                      </td>
                                      <td className="px-3 py-2.5">
                                        <p className="whitespace-nowrap font-semibold text-slate-800">
                                          {p.hadir + p.terlambat} hadir
                                        </p>
                                        {(p.terlambat > 0 || p.izin_sakit > 0 || p.alfa > 0) && (
                                          <div className="mt-1 flex flex-wrap gap-1">
                                            {p.terlambat > 0 && (
                                              <span className="inline-flex whitespace-nowrap rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200/80">
                                                Telat {p.terlambat}
                                              </span>
                                            )}
                                            {p.izin_sakit > 0 && (
                                              <span className="inline-flex whitespace-nowrap rounded-full bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800 ring-1 ring-sky-200/80">
                                                I/S {p.izin_sakit}
                                              </span>
                                            )}
                                            {p.alfa > 0 && (
                                              <span className="inline-flex whitespace-nowrap rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 ring-1 ring-rose-200/80">
                                                Alfa {p.alfa}
                                              </span>
                                            )}
                                          </div>
                                        )}
                                      </td>
                                      <td className="px-3 py-2.5 text-center">
                                        <StatusBadge status={p.status} />
                                      </td>
                                    </tr>
                                  ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                      <CardMiniPagination
                        total={data.pertemuan.pertemuan_terbaru.length}
                        page={pertemuanPage}
                        onChange={setPertemuanPage}
                      />
                    </>
                  )}
                </div>
              </div>
            </section>
          )}
        </div>
      ) : null}
    </DashboardLayout>
  )
}
