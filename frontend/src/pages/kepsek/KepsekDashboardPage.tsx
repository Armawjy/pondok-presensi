import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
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
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          {([
            { value: 'semua', label: 'Semua Santri' },
            { value: 'putra', label: 'Putra' },
            { value: 'putri', label: 'Putri' },
          ] as const).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setGender(opt.value)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                gender === opt.value
                  ? 'bg-pondok-800 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void loadData(gender)}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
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
        </div>
      ) : null}
    </DashboardLayout>
  )
}
