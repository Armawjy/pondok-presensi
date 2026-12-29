import { useCallback, useEffect, useMemo, useState } from 'react'
import { FileSpreadsheet, FileText, Loader2, RefreshCw, Search, X } from 'lucide-react'
import { EmptyState } from '../../components/ui/EmptyState'
import { Pagination } from '../../components/ui/Pagination'
import { useToast } from '../../hooks/useToast'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import { extractApiErrorMessage, openOrDownloadProtectedFile } from '../../services/api'
import {
  buildReportExportUrl,
  fetchReport,
  fetchReportLookups,
  type ReportData,
  type ReportType,
} from '../../services/reportService'

const TABS: Array<{ id: ReportType; label: string }> = [
  { id: 'absensi-santri', label: 'Absensi Santri' },
  { id: 'absensi-guru', label: 'Absensi Guru' },
  { id: 'ibadah-dhuha', label: 'Sholat Dhuha' },
  { id: 'ibadah-dzuhur', label: 'Sholat Dzuhur' },
  { id: 'pertemuan-kelas', label: 'Pertemuan Kelas' },
]

export function LaporanPage() {
  const toast = useToast()
  const [activeType, setActiveType] = useState<ReportType>('absensi-santri')
  const [kelasList, setKelasList] = useState<Array<{ id: number; nama: string }>>([])

  const [tanggalMulai, setTanggalMulai] = useState(() => {
    const d = new Date()
    d.setDate(1)
    return d.toISOString().slice(0, 10)
  })
  const [tanggalSelesai, setTanggalSelesai] = useState(() => new Date().toISOString().slice(0, 10))
  const [kelasId, setKelasId] = useState('')
  const [gender, setGender] = useState('')
  const [status, setStatus] = useState('')

  const [report, setReport] = useState<ReportData | null>(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState<'excel' | 'pdf' | null>(null)

  const [search, setSearch] = useState('')
  const [perPage, setPerPage] = useState(15)
  const [page, setPage] = useState(1)

  const filters = {
    tanggal_mulai: tanggalMulai,
    tanggal_selesai: tanggalSelesai,
    kelas_id: activeType !== 'absensi-guru' ? kelasId || undefined : undefined,
    jenis_kelamin: activeType !== 'absensi-guru' ? gender || undefined : undefined,
    status: status || undefined,
  }

  const handleExport = async (format: 'excel' | 'pdf') => {
    setExporting(format)
    try {
      const url = buildReportExportUrl(activeType, format, filters)
      await openOrDownloadProtectedFile(
        url,
        format === 'excel' ? { downloadFilename: `${activeType}-${tanggalMulai}.xlsx` } : undefined,
      )
    } catch (err) {
      toast.error('Gagal mengekspor laporan', extractApiErrorMessage(err))
    } finally {
      setExporting(null)
    }
  }

  useEffect(() => {
    void fetchReportLookups().then((res) => setKelasList(res.kelas)).catch(() => {})
  }, [])

  const loadReport = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchReport(activeType, {
        tanggal_mulai: tanggalMulai,
        tanggal_selesai: tanggalSelesai,
        kelas_id: activeType !== 'absensi-guru' ? kelasId || undefined : undefined,
        jenis_kelamin: activeType !== 'absensi-guru' ? gender || undefined : undefined,
        status: status || undefined,
      })
      setReport(data)
    } catch (err) {
      toast.error('Gagal memuat laporan', extractApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [activeType, tanggalMulai, tanggalSelesai, kelasId, gender, status, toast])

  useEffect(() => {
    void loadReport()
  }, [loadReport])

  useEffect(() => {
    setPage(1)
  }, [search, perPage, activeType, tanggalMulai, tanggalSelesai, kelasId, gender, status])

  const filteredRows = useMemo(() => {
    if (!report) return []
    const q = search.trim().toLowerCase()
    if (!q) return report.rows
    return report.rows.filter((row) => row.some((cell) => String(cell ?? '').toLowerCase().includes(q)))
  }, [report, search])

  const totalFiltered = filteredRows.length
  const lastPage = Math.max(1, Math.ceil(totalFiltered / perPage))
  const safePage = Math.min(page, lastPage)

  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * perPage
    return filteredRows.slice(start, start + perPage)
  }, [filteredRows, safePage, perPage])

  const paginationMeta = useMemo(
    () => ({
      current_page: safePage,
      last_page: lastPage,
      per_page: perPage,
      total: totalFiltered,
    }),
    [safePage, lastPage, perPage, totalFiltered],
  )

  const isIbadah = activeType === 'ibadah-dhuha' || activeType === 'ibadah-dzuhur'

  return (
    <DashboardLayout
      title="Laporan & Export Data"
      subtitle="Laporan terpisah absensi guru, absensi santri, Sholat Dhuha, dan Sholat Dzuhur (Export Excel & PDF)"
    >
      <div className="mb-5 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm sm:inline-flex sm:flex-wrap">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => { setActiveType(t.id); setStatus('') }}
              className={`rounded-lg px-2.5 py-1.5 text-center text-[11px] font-semibold transition sm:px-3.5 sm:text-xs ${
                activeType === t.id ? 'bg-pondok-800 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2 lg:flex lg:shrink-0">
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => void handleExport('excel')}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {exporting === 'excel' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />} Export Excel
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => void handleExport('pdf')}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
          >
            {exporting === 'pdf' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />} Export PDF
          </button>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4 lg:grid-cols-5">
        <div className="min-w-0">
          <label className="mb-1 block text-[11px] font-semibold text-slate-500 uppercase">Dari Tanggal</label>
          <input type="date" value={tanggalMulai} onChange={(e) => setTanggalMulai(e.target.value)} className="w-full min-w-0 rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs sm:px-3" />
        </div>
        <div className="min-w-0">
          <label className="mb-1 block text-[11px] font-semibold text-slate-500 uppercase">Sampai Tanggal</label>
          <input type="date" value={tanggalSelesai} onChange={(e) => setTanggalSelesai(e.target.value)} className="w-full min-w-0 rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs sm:px-3" />
        </div>
        {activeType !== 'absensi-guru' && (
          <>
            <div className="min-w-0">
              <label className="mb-1 block text-[11px] font-semibold text-slate-500 uppercase">Kelas</label>
              <select value={kelasId} onChange={(e) => setKelasId(e.target.value)} className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:px-3">
                <option value="">Semua Kelas</option>
                {kelasList.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
              </select>
            </div>
            <div className="min-w-0">
              <label className="mb-1 block text-[11px] font-semibold text-slate-500 uppercase">Putra / Putri</label>
              <select value={gender} onChange={(e) => setGender(e.target.value)} className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:px-3">
                <option value="">Semua</option>
                <option value="putra">Putra</option>
                <option value="putri">Putri</option>
              </select>
            </div>
          </>
        )}
        <div className="col-span-2 min-w-0 lg:col-span-1">
          <label className="mb-1 block text-[11px] font-semibold text-slate-500 uppercase">Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:px-3">
            <option value="">Semua Status</option>
            {isIbadah ? (
              <>
                <option value="hadir">Hadir</option>
                <option value="tidak_hadir">Tidak Hadir</option>
              </>
            ) : activeType === 'absensi-guru' ? (
              <>
                <option value="hadir">Hadir</option>
                <option value="terlambat">Terlambat</option>
                <option value="sakit">Sakit</option>
                <option value="dinas_luar">Dinas Luar</option>
                <option value="cuti">Cuti</option>
                <option value="alfa">Alfa</option>
              </>
            ) : activeType === 'pertemuan-kelas' ? (
              <>
                <option value="hadir">Hadir</option>
                <option value="terlambat">Terlambat</option>
                <option value="sakit">Sakit</option>
                <option value="izin">Izin</option>
                <option value="alfa">Alfa</option>
              </>
            ) : (
              <>
                <option value="hadir">Hadir</option>
                <option value="terlambat">Terlambat</option>
                <option value="sakit">Sakit</option>
                <option value="izin">Izin</option>
                <option value="izin_pulang">Izin Pulang</option>
                <option value="alfa">Alfa</option>
              </>
            )}
          </select>
        </div>
      </div>

      {report && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-3 text-xs font-semibold text-pondok-950">
          <div className="flex flex-wrap gap-4">
            <span>Total: {report.summary.total}</span>
            <span>Hadir: {report.summary.hadir}</span>
            {report.summary.terlambat !== undefined && <span>Terlambat: {report.summary.terlambat}</span>}
            {report.summary.alfa !== undefined && <span>Alfa: {report.summary.alfa}</span>}
            {report.summary.tidak_hadir !== undefined && <span>Tidak Hadir: {report.summary.tidak_hadir}</span>}
            <span>Persentase: {report.summary.persentase_hadir}%</span>
          </div>
          <button type="button" onClick={() => void loadReport()} className="inline-flex items-center gap-1 hover:underline">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Segarkan
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {report && report.rows.length > 0 && (
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-slate-200 px-3.5 py-3 sm:flex sm:justify-between sm:px-4">
            <div className="relative min-w-0 sm:max-w-sm sm:flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, NIS/NIP, kelas..."
                className="w-full rounded-xl border border-slate-300 py-1.5 pr-8 pl-9 text-xs outline-none focus:border-pondok-600"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Hapus pencarian"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              {search.trim() !== '' && (
                <span className="hidden text-[11px] font-medium text-slate-500 sm:inline">
                  Ditemukan <strong className="text-slate-800">{totalFiltered}</strong> dari {report.rows.length} baris
                </span>
              )}
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <label htmlFor="laporan-per-page" className="hidden sm:inline">Tampilkan</label>
                <select
                  id="laporan-per-page"
                  value={perPage}
                  onChange={(e) => setPerPage(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none focus:border-pondok-600"
                >
                  {[15, 25, 50, 100].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
                <span>baris</span>
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Memuat laporan...</div>
        ) : !report || report.rows.length === 0 ? (
          <EmptyState title="Tidak ada data laporan pada filter ini" />
        ) : pagedRows.length === 0 ? (
          <EmptyState
            title={`Tidak ada hasil untuk "${search}"`}
            description="Coba kata kunci lain seperti nama santri, NIS, kelas, tanggal, atau status."
          />
        ) : (
          <>
            <div className="no-scrollbar overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600 uppercase">
                  <tr>
                    {report.columns.map((c) => {
                      const canWrapHeader = ['Nama Santri', 'Nama Guru', 'Guru Pencatat', 'Mata Pelajaran', 'Keterangan'].includes(c)
                      return (
                        <th
                          key={c}
                          className={`${canWrapHeader ? '' : 'whitespace-nowrap'} px-3 py-2.5`}
                        >
                          {c}
                        </th>
                      )
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedRows.map((row, idx) => (
                    <tr key={`${safePage}-${idx}`} className="hover:bg-slate-50/70">
                      {row.map((cell, ci) => {
                        const colName = report.columns[ci] ?? ''
                        const wrapCols = ['Keterangan', 'Nama Santri', 'Nama Guru', 'Guru Pencatat', 'Mata Pelajaran', 'Kelas']
                        const isWrap = wrapCols.includes(colName)
                        const isKet = colName === 'Keterangan'
                        return (
                          <td
                            key={ci}
                            className={`${
                              isWrap ? 'whitespace-normal leading-snug' : 'whitespace-nowrap'
                            } ${isKet ? 'min-w-[160px] max-w-[260px]' : ''} px-3 py-2.5 align-middle text-slate-700`}
                          >
                            {cell}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={paginationMeta} onPageChange={setPage} />
          </>
        )}
      </div>
    </DashboardLayout>
  )
}
