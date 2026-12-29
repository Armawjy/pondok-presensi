import { useEffect, useMemo, useState } from 'react'
import { BookOpenCheck, CheckCircle2, ClipboardList, Loader2, MoonStar, Printer, Sun } from 'lucide-react'
import { EmptyState } from '../../components/ui/EmptyState'
import { StatCard } from '../../components/ui/StatCard'
import { useToast } from '../../hooks/useToast'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import { extractApiErrorMessage, openOrDownloadProtectedFile } from '../../services/api'
import {
  fetchSantriRiwayat,
  getSantriRiwayatPdfUrl,
  type SantriRiwayatResponse,
} from '../../services/santriService'

function getProgressBarClass(value: number): string {
  if (value >= 75) return 'bg-pondok-600'
  if (value >= 50) return 'bg-amber-500'
  return 'bg-rose-500'
}

function getPercentTextClass(value: number): string {
  if (value >= 75) return 'text-pondok-700'
  if (value >= 50) return 'text-amber-700'
  return 'text-rose-700'
}

export function SantriRiwayatPage() {
  const toast = useToast()
  const [data, setData] = useState<SantriRiwayatResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [printing, setPrinting] = useState(false)

  useEffect(() => {
    setLoading(true)
    setError(null)
    const currentMonth = new Date().toISOString().slice(0, 7)
    fetchSantriRiwayat(currentMonth)
      .then(setData)
      .catch((err) => setError(extractApiErrorMessage(err, 'Gagal memuat riwayat kehadiran.')))
      .finally(() => setLoading(false))
  }, [])

  const semesterRows = useMemo(() => data?.semester_summary ?? [], [data])

  const totals = useMemo(() => {
    const totalPertemuan = semesterRows.reduce((acc, r) => acc + r.kelas.total_pertemuan, 0)
    const totalKelasHadir = semesterRows.reduce((acc, r) => acc + r.kelas.hadir + r.kelas.terlambat, 0)
    const kelasPct = totalPertemuan > 0 ? Math.round((totalKelasHadir / totalPertemuan) * 1000) / 10 : 0

    const dhuhaHadir = semesterRows.reduce((acc, r) => acc + r.ibadah.dhuha_hadir, 0)
    const dhuhaTotal = semesterRows.reduce((acc, r) => acc + r.ibadah.dhuha_total, 0)
    const dzuhurHadir = semesterRows.reduce((acc, r) => acc + r.ibadah.dzuhur_hadir, 0)
    const dzuhurTotal = semesterRows.reduce((acc, r) => acc + r.ibadah.dzuhur_total, 0)

    return { totalPertemuan, totalKelasHadir, kelasPct, dhuhaHadir, dhuhaTotal, dzuhurHadir, dzuhurTotal }
  }, [semesterRows])

  const handlePrintPdf = async () => {
    setPrinting(true)
    try {
      await openOrDownloadProtectedFile(getSantriRiwayatPdfUrl())
    } catch (err) {
      toast.error('Gagal membuka PDF', extractApiErrorMessage(err))
    } finally {
      setPrinting(false)
    }
  }

  return (
    <DashboardLayout
      title="Riwayat Kehadiran"
      subtitle="Rekap keaktifan santri per semester (Pertemuan Kelas & Sholat Dhuha/Dzuhur terpisah)"
    >
      {/* 4 Kartu Ringkasan Kompak */}
      <section className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Total Pertemuan"
          value={totals.totalPertemuan}
          subtext="Seluruh semester tercatat"
          icon={BookOpenCheck}
          tone="emerald"
        />
        <StatCard
          label="Kehadiran Kelas"
          value={totals.totalPertemuan > 0 ? `${totals.kelasPct}%` : '-'}
          subtext={
            totals.totalPertemuan > 0
              ? `${totals.totalKelasHadir} dari ${totals.totalPertemuan} pertemuan`
              : 'Belum ada pertemuan'
          }
          icon={CheckCircle2}
          tone="teal"
        />
        <StatCard
          label="Sholat Dhuha"
          value={totals.dhuhaTotal > 0 ? `${totals.dhuhaHadir}/${totals.dhuhaTotal}` : '-'}
          subtext={totals.dhuhaTotal > 0 ? 'Sesi hadir / tercatat' : 'Belum ada sesi'}
          icon={Sun}
          tone="amber"
        />
        <StatCard
          label="Sholat Dzuhur"
          value={totals.dzuhurTotal > 0 ? `${totals.dzuhurHadir}/${totals.dzuhurTotal}` : '-'}
          subtext={totals.dzuhurTotal > 0 ? 'Sesi hadir / tercatat' : 'Belum ada sesi'}
          icon={MoonStar}
          tone="sky"
        />
      </section>

      {/* Kartu Utama: Tabel Rekap per Semester */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-pondok-700">
              <ClipboardList className="h-4 w-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Riwayat Aktivitas &amp; Kehadiran per Semester
                </h2>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-pondok-800">
                  {semesterRows.length} semester
                </span>
              </div>
              {data?.santri && (
                <p className="mt-0.5 text-xs text-slate-500">
                  {data.santri.nama_lengkap} · NIS {data.santri.nis} · Kelas {data.santri.kelas}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={printing || semesterRows.length === 0}
            onClick={() => void handlePrintPdf()}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-pondok-800 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-pondok-900 disabled:opacity-50"
          >
            {printing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />}
            <span>Versi Cetak (PDF)</span>
          </button>
        </div>

        <div className="p-4 sm:p-5">
          {loading ? (
            <div className="rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              Memuat rekap kehadiran semester...
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
              {error}
            </div>
          ) : semesterRows.length === 0 ? (
            <div className="rounded-xl border border-slate-200">
              <EmptyState title="Belum ada data semester yang tercatat" />
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <div className="no-scrollbar overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="border-b border-emerald-200/80 bg-emerald-50/90 text-[11px] font-bold text-pondok-950">
                    <tr className="divide-x divide-emerald-200/50">
                      <th className="w-10 px-3 py-3 text-center">#</th>
                      <th className="px-4 py-3 text-left">Semester</th>
                      <th className="px-3 py-3 text-center">Status Santri</th>
                      <th className="px-4 py-3 text-center">Pertemuan Kelas</th>
                      <th className="min-w-[120px] px-4 py-3 text-left">% Kelas</th>
                      <th className="px-4 py-3 text-center">Sholat Dhuha</th>
                      <th className="px-4 py-3 text-center">Sholat Dzuhur</th>
                      <th className="min-w-[120px] px-4 py-3 text-left">% Ibadah</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {semesterRows.map((row, idx) => {
                      const hasKelas = row.kelas.total_pertemuan > 0
                      const kelasHadir = row.kelas.hadir + row.kelas.terlambat
                      const hasDhuha = row.ibadah.dhuha_total > 0
                      const hasDzuhur = row.ibadah.dzuhur_total > 0
                      const hasIbadah = hasDhuha || hasDzuhur

                      return (
                        <tr
                          key={row.semester_id}
                          className="divide-x divide-slate-100 transition hover:bg-emerald-50/30"
                        >
                          <td className="px-3 py-3.5 text-center font-medium text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-left">
                            <span className="font-semibold text-slate-900">{row.semester_label}</span>
                            {row.is_active && (
                              <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                Aktif
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3.5 text-center">
                            <span
                              className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                                row.status_santri === 'AKTIF'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                  : 'border-slate-200 bg-slate-100 text-slate-600'
                              }`}
                            >
                              {row.status_santri === 'AKTIF' ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-center">
                            {hasKelas ? (
                              <div className="inline-flex flex-col items-center gap-1">
                                <span className="font-semibold text-slate-800">
                                  {kelasHadir} / {row.kelas.total_pertemuan} hadir
                                </span>
                                {(row.kelas.terlambat > 0 ||
                                  row.kelas.sakit > 0 ||
                                  row.kelas.izin > 0 ||
                                  row.kelas.alfa > 0) && (
                                  <div className="flex flex-wrap justify-center gap-1 text-[10px] font-semibold">
                                    {row.kelas.terlambat > 0 && (
                                      <span className="rounded-full bg-amber-50 px-1.5 py-0.5 text-amber-800 ring-1 ring-amber-200/80">
                                        Telat {row.kelas.terlambat}
                                      </span>
                                    )}
                                    {row.kelas.sakit > 0 && (
                                      <span className="rounded-full bg-orange-50 px-1.5 py-0.5 text-orange-800 ring-1 ring-orange-200/80">
                                        Sakit {row.kelas.sakit}
                                      </span>
                                    )}
                                    {row.kelas.izin > 0 && (
                                      <span className="rounded-full bg-sky-50 px-1.5 py-0.5 text-sky-800 ring-1 ring-sky-200/80">
                                        Izin {row.kelas.izin}
                                      </span>
                                    )}
                                    {row.kelas.alfa > 0 && (
                                      <span className="rounded-full bg-rose-50 px-1.5 py-0.5 text-rose-700 ring-1 ring-rose-200/80">
                                        Alfa {row.kelas.alfa}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="italic text-slate-400">Belum ada</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            {hasKelas ? (
                              <div>
                                <div className="flex items-center justify-between gap-2 text-[11px]">
                                  <span className="font-medium text-slate-500">Hadir</span>
                                  <span className={`font-bold ${getPercentTextClass(row.kelas.persentase)}`}>
                                    {row.kelas.persentase.toFixed(1)}%
                                  </span>
                                </div>
                                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                  <div
                                    className={`h-full rounded-full transition-all ${getProgressBarClass(row.kelas.persentase)}`}
                                    style={{ width: `${Math.min(100, Math.max(0, row.kelas.persentase))}%` }}
                                  />
                                </div>
                              </div>
                            ) : (
                              <p className="text-center font-medium text-slate-400">-</p>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-center">
                            {hasDhuha ? (
                              <span className="font-semibold text-slate-800">
                                {row.ibadah.dhuha_hadir} / {row.ibadah.dhuha_total} hadir
                              </span>
                            ) : (
                              <span className="italic text-slate-400">Belum ada</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-center">
                            {hasDzuhur ? (
                              <span className="font-semibold text-slate-800">
                                {row.ibadah.dzuhur_hadir} / {row.ibadah.dzuhur_total} hadir
                              </span>
                            ) : (
                              <span className="italic text-slate-400">Belum ada</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            {hasIbadah ? (
                              <div>
                                <div className="flex items-center justify-between gap-2 text-[11px]">
                                  <span className="font-medium text-slate-500">Hadir</span>
                                  <span className={`font-bold ${getPercentTextClass(row.ibadah.persentase)}`}>
                                    {row.ibadah.persentase.toFixed(1)}%
                                  </span>
                                </div>
                                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                  <div
                                    className={`h-full rounded-full transition-all ${getProgressBarClass(row.ibadah.persentase)}`}
                                    style={{ width: `${Math.min(100, Math.max(0, row.ibadah.persentase))}%` }}
                                  />
                                </div>
                              </div>
                            ) : (
                              <p className="text-center font-medium text-slate-400">-</p>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-[11px] text-slate-500">
          Data <strong className="text-slate-700">Pertemuan Kelas</strong> dan{' '}
          <strong className="text-slate-700">Sholat Dhuha / Dzuhur</strong> dihitung dan ditampilkan
          secara terpisah. Gunakan tombol <strong className="text-slate-700">Versi Cetak (PDF)</strong>{' '}
          di kanan atas untuk mengunduh rekap resmi.
        </div>
      </section>
    </DashboardLayout>
  )
}
