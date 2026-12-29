import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import {
  BookOpenCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Edit2,
  Eye,
  Loader2,
  Search,
  Trash2,
  TrendingUp,
} from 'lucide-react'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { EmptyState } from '../../components/ui/EmptyState'
import { Modal } from '../../components/ui/Modal'
import { Pagination } from '../../components/ui/Pagination'
import { StatCard } from '../../components/ui/StatCard'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useAuth } from '../../hooks/useAuth'
import { useToast } from '../../hooks/useToast'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import { extractApiErrorMessage } from '../../services/api'
import {
  deleteAdminPertemuan,
  fetchPertemuanMonitoring,
  fetchPertemuanMonitoringDetail,
  updateJadwalTargetPertemuan,
  type PertemuanDetail,
  type PertemuanMonitoringResponse,
} from '../../services/pertemuanService'

const PER_PAGE = 10

function formatSemesterLabel(label: string): string {
  const trimmed = label.trim()
  return trimmed ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1) : '-'
}

function getPercentBadgeClass(value: number, hasData: boolean): string {
  if (!hasData) return 'border-slate-200 bg-slate-100 text-slate-500'
  if (value >= 75) return 'border-emerald-200 bg-emerald-50 text-emerald-800'
  if (value >= 50) return 'border-amber-200 bg-amber-50 text-amber-800'
  return 'border-rose-200 bg-rose-50 text-rose-700'
}

export function PertemuanMonitoringPage() {
  const { user } = useAuth()
  const toast = useToast()
  const isAdmin = user?.role === 'admin'

  const [tab, setTab] = useState<'jadwal' | 'riwayat'>('jadwal')
  const [data, setData] = useState<PertemuanMonitoringResponse | null>(null)
  const [semesterId, setSemesterId] = useState<number | undefined>(undefined)
  const [kelasId, setKelasId] = useState('')
  const [guruId, setGuruId] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [jadwalPage, setJadwalPage] = useState(1)
  const [riwayatPage, setRiwayatPage] = useState(1)

  const [detail, setDetail] = useState<PertemuanDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  const [targetEdit, setTargetEdit] = useState<{
    jadwal_id: number
    mata_pelajaran: string
    kelas: string
    value: number
  } | null>(null)
  const [targetSaving, setTargetSaving] = useState(false)

  const [deleting, setDeleting] = useState<{ id: number; label: string } | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const loadData = useCallback(
    async (opts?: { sem?: number }) => {
      setLoading(true)
      try {
        const res = await fetchPertemuanMonitoring({
          semester_id: opts?.sem ?? semesterId,
          kelas_id: kelasId ? Number(kelasId) : undefined,
          guru_id: guruId ? Number(guruId) : undefined,
          search: search.trim() || undefined,
        })
        setData(res)
        if (!opts?.sem && !semesterId && res.selected_semester_id) {
          setSemesterId(res.selected_semester_id)
        }
      } catch (err) {
        toast.error('Gagal memuat monitoring pertemuan', extractApiErrorMessage(err))
      } finally {
        setLoading(false)
      }
    },
    [semesterId, kelasId, guruId, search, toast],
  )

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData()
    }, 250)
    return () => clearTimeout(timer)
  }, [loadData])

  const openDetail = async (id: number) => {
    setDetailLoading(true)
    setDetail(null)
    try {
      const res = await fetchPertemuanMonitoringDetail(id)
      setDetail(res)
    } catch (err) {
      toast.error('Gagal memuat detail pertemuan', extractApiErrorMessage(err))
    } finally {
      setDetailLoading(false)
    }
  }

  const handleSaveTarget = async (e: FormEvent) => {
    e.preventDefault()
    if (!targetEdit) return
    setTargetSaving(true)
    try {
      const res = await updateJadwalTargetPertemuan(targetEdit.jadwal_id, targetEdit.value)
      toast.success('Target Diperbarui', res.message)
      setTargetEdit(null)
      void loadData()
    } catch (err) {
      toast.error('Gagal mengubah target', extractApiErrorMessage(err))
    } finally {
      setTargetSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    setDeleteLoading(true)
    try {
      await deleteAdminPertemuan(deleting.id)
      toast.success('Dihapus', 'Data pertemuan berhasil dihapus.')
      setDeleting(null)
      void loadData()
    } catch (err) {
      toast.error('Gagal menghapus', extractApiErrorMessage(err))
    } finally {
      setDeleteLoading(false)
    }
  }

  const selectedSemesterLabel = useMemo(() => {
    const found = data?.lookups.semesters.find((s) => s.id === (semesterId ?? data?.selected_semester_id))
    return found ? formatSemesterLabel(found.label) : '-'
  }, [data, semesterId])

  const jadwalRows = useMemo(() => data?.rekap_jadwal ?? [], [data])
  const jadwalLastPage = Math.max(1, Math.ceil(jadwalRows.length / PER_PAGE))
  const safeJadwalPage = Math.min(jadwalPage, jadwalLastPage)
  const pagedJadwals = useMemo(
    () => jadwalRows.slice((safeJadwalPage - 1) * PER_PAGE, safeJadwalPage * PER_PAGE),
    [jadwalRows, safeJadwalPage],
  )
  const jadwalMeta = useMemo(
    () => ({ current_page: safeJadwalPage, last_page: jadwalLastPage, per_page: PER_PAGE, total: jadwalRows.length }),
    [safeJadwalPage, jadwalLastPage, jadwalRows.length],
  )

  const riwayatRows = useMemo(() => data?.riwayat_pertemuan ?? [], [data])
  const riwayatLastPage = Math.max(1, Math.ceil(riwayatRows.length / PER_PAGE))
  const safeRiwayatPage = Math.min(riwayatPage, riwayatLastPage)
  const pagedRiwayat = useMemo(
    () => riwayatRows.slice((safeRiwayatPage - 1) * PER_PAGE, safeRiwayatPage * PER_PAGE),
    [riwayatRows, safeRiwayatPage],
  )
  const riwayatMeta = useMemo(
    () => ({ current_page: safeRiwayatPage, last_page: riwayatLastPage, per_page: PER_PAGE, total: riwayatRows.length }),
    [safeRiwayatPage, riwayatLastPage, riwayatRows.length],
  )

  return (
    <DashboardLayout
      title={isAdmin ? 'Monitoring & Kelola Pertemuan Kelas' : 'Monitoring Pertemuan Kelas'}
      subtitle={
        isAdmin
          ? 'Pantau progres pertemuan guru, atur target pertemuan per semester (Ganjil/Genap), dan kelola jurnal'
          : 'Pantau realisasi pertemuan guru dan kehadiran santri per mata pelajaran (mode hanya baca)'
      }
    >
      {/* KPI */}
      <section className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Pertemuan"
          value={data?.summary.total_pertemuan ?? 0}
          subtext="Terlaksana semester terpilih"
          icon={BookOpenCheck}
          tone="emerald"
        />
        <StatCard
          label="Jadwal Aktif"
          value={data?.summary.total_jadwal ?? 0}
          subtext="Mata pelajaran & kelas"
          icon={CalendarDays}
          tone="teal"
        />
        <StatCard
          label="Rata-rata Progres"
          value={`${data?.summary.rata_rata_progres ?? 0}%`}
          subtext="Terhadap target semester"
          icon={TrendingUp}
          tone="sky"
        />
        <StatCard
          label="Rata-rata Kehadiran"
          value={`${data?.summary.rata_rata_kehadiran ?? 0}%`}
          subtext="Santri hadir & terlambat"
          icon={CheckCircle2}
          tone="amber"
        />
      </section>

      {/* Toolbar Filter */}
      <div className="mb-5 grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4 lg:flex lg:items-center lg:gap-2.5">
        <select
          value={semesterId ?? ''}
          onChange={(e) => {
            const id = Number(e.target.value)
            setSemesterId(id)
            setJadwalPage(1)
            setRiwayatPage(1)
          }}
          className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs outline-none focus:border-pondok-600 sm:px-3 sm:text-sm lg:w-auto"
        >
          {data?.lookups.semesters.map((s) => (
            <option key={s.id} value={s.id}>
              {formatSemesterLabel(s.label)}{s.is_active ? ' (Aktif)' : ''}
            </option>
          ))}
        </select>

        <select
          value={kelasId}
          onChange={(e) => {
            setKelasId(e.target.value)
            setJadwalPage(1)
            setRiwayatPage(1)
          }}
          className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs outline-none focus:border-pondok-600 sm:px-3 sm:text-sm lg:w-auto"
        >
          <option value="">Semua Kelas</option>
          {data?.lookups.kelas.map((k) => (
            <option key={k.id} value={k.id}>{k.nama}</option>
          ))}
        </select>

        <select
          value={guruId}
          onChange={(e) => {
            setGuruId(e.target.value)
            setJadwalPage(1)
            setRiwayatPage(1)
          }}
          className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs outline-none focus:border-pondok-600 sm:px-3 sm:text-sm lg:w-auto"
        >
          <option value="">Semua Guru</option>
          {data?.lookups.gurus.map((g) => (
            <option key={g.id} value={g.id}>{g.nama}</option>
          ))}
        </select>

        <div className="relative min-w-0 lg:max-w-xs lg:flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setJadwalPage(1)
              setRiwayatPage(1)
            }}
            placeholder="Cari mapel / materi..."
            className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-xs outline-none focus:border-pondok-600 sm:text-sm"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-4 grid w-full grid-cols-2 rounded-xl border border-slate-200 bg-white p-1 shadow-sm sm:inline-flex sm:w-auto">
        <button
          type="button"
          onClick={() => setTab('jadwal')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
            tab === 'jadwal' ? 'bg-pondok-800 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Progres per Jadwal
        </button>
        <button
          type="button"
          onClick={() => setTab('riwayat')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
            tab === 'riwayat' ? 'bg-pondok-800 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Jurnal Pertemuan
        </button>
      </div>

      {/* Table Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 border-t-4 border-t-pondok-800 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            {tab === 'jadwal' ? (
              <BookOpenCheck className="h-4 w-4 text-pondok-700" />
            ) : (
              <ClipboardList className="h-4 w-4 text-pondok-700" />
            )}
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {tab === 'jadwal' ? 'Progres Pertemuan per Jadwal' : 'Jurnal Pertemuan Kelas'}
              </h2>
              <p className="text-[11px] text-slate-500">Semester: {selectedSemesterLabel}</p>
            </div>
          </div>
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-pondok-800">
            {tab === 'jadwal' ? `${jadwalRows.length} jadwal` : `${riwayatRows.length} pertemuan`}
          </span>
        </div>

        <div className="p-4 sm:p-5">
          {loading && !data ? (
            <div className="rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              Memuat data pertemuan...
            </div>
          ) : tab === 'jadwal' ? (
            jadwalRows.length === 0 ? (
              <div className="rounded-xl border border-slate-200">
                <EmptyState title="Tidak ada jadwal pelajaran sesuai filter" />
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="no-scrollbar overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-emerald-200/80 bg-emerald-50/90 text-xs font-bold text-pondok-950">
                      <tr className="divide-x divide-emerald-200/50">
                        <th className="w-12 px-3 py-3 text-center">#</th>
                        <th className="px-4 py-3">Mata Pelajaran</th>
                        <th className="px-3 py-3 text-center">Kelas</th>
                        <th className="px-4 py-3">Guru &amp; No. HP</th>
                        <th className="px-4 py-3">Hari &amp; Jam</th>
                        <th className="px-4 py-3">Progres Semester</th>
                        <th className="px-3 py-3 text-center">Rata-rata Hadir</th>
                        {isAdmin && <th className="px-4 py-3 text-right">Target</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pagedJadwals.map((row, idx) => (
                        <tr key={row.jadwal_id} className="divide-x divide-slate-100 transition hover:bg-emerald-50/30">
                          <td className="px-3 py-3.5 text-center font-medium text-slate-400">
                            {(safeJadwalPage - 1) * PER_PAGE + idx + 1}
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-semibold text-slate-900">{row.mata_pelajaran}</p>
                            <p className="font-mono text-[11px] text-slate-400">{row.kode_mapel}</p>
                          </td>
                          <td className="px-3 py-3.5 text-center whitespace-nowrap">
                            <span className="inline-flex rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                              {row.kelas}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="text-xs font-semibold text-slate-800">{row.guru}</p>
                            <p className="font-mono text-[11px] text-slate-500">{row.guru_no_hp || '-'}</p>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <p className="text-xs font-semibold text-pondok-900">{row.hari_label}</p>
                            <p className="font-mono text-[11px] text-slate-500">{row.jam}</p>
                          </td>
                          <td className="min-w-[165px] px-4 py-3.5">
                            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                              <span className="text-slate-800">{row.terlaksana} / {row.target_pertemuan}</span>
                              <span className="text-pondok-700">{row.progres_persen}%</span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-pondok-600 transition-all"
                                style={{ width: `${Math.min(100, row.progres_persen)}%` }}
                              />
                            </div>
                          </td>
                          <td className="px-3 py-3.5 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${getPercentBadgeClass(
                                row.rata_kehadiran,
                                row.terlaksana > 0,
                              )}`}
                            >
                              {row.terlaksana > 0 ? `${row.rata_kehadiran}%` : 'Belum ada'}
                            </span>
                          </td>
                          {isAdmin && (
                            <td className="px-4 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  setTargetEdit({
                                    jadwal_id: row.jadwal_id,
                                    mata_pelajaran: row.mata_pelajaran,
                                    kelas: row.kelas,
                                    value: row.target_pertemuan,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-pondok-800 hover:bg-emerald-100"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                                <span>Ubah</span>
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination meta={jadwalMeta} onPageChange={setJadwalPage} />
              </div>
            )
          ) : riwayatRows.length === 0 ? (
            <div className="rounded-xl border border-slate-200">
              <EmptyState title="Belum ada jurnal pertemuan sesuai filter" />
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <div className="no-scrollbar overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-emerald-200/80 bg-emerald-50/90 text-xs font-bold text-pondok-950">
                    <tr className="divide-x divide-emerald-200/50">
                      <th className="w-12 px-3 py-3 text-center">#</th>
                      <th className="px-3.5 py-3">Tanggal</th>
                      <th className="px-3 py-3 text-center">Pert.</th>
                      <th className="px-3.5 py-3">Mapel &amp; Kelas</th>
                      <th className="px-3.5 py-3">Guru</th>
                      <th className="px-3.5 py-3">Materi</th>
                      <th className="px-3.5 py-3">Rekap Kehadiran</th>
                      <th className="px-3 py-3 text-center">Status</th>
                      <th className="px-3.5 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedRiwayat.map((p, idx) => {
                      const hadirTotal = p.rekap.hadir + p.rekap.terlambat
                      return (
                        <tr key={p.id} className="divide-x divide-slate-100 transition hover:bg-emerald-50/30">
                          <td className="px-3 py-3.5 text-center font-medium text-slate-400">
                            {(safeRiwayatPage - 1) * PER_PAGE + idx + 1}
                          </td>
                          <td className="px-3.5 py-3.5 text-xs font-medium text-slate-900 whitespace-nowrap">{p.tanggal}</td>
                          <td className="px-3 py-3.5 text-center text-xs font-bold text-pondok-800 whitespace-nowrap">
                            Ke-{p.pertemuan_ke}/{p.target_pertemuan}
                          </td>
                          <td className="px-3.5 py-3.5">
                            <p className="text-xs font-semibold text-slate-900">{p.mata_pelajaran}</p>
                            <p className="text-[11px] text-slate-500">Kelas {p.kelas}</p>
                          </td>
                          <td className="px-3.5 py-3.5 text-xs text-slate-700">{p.guru}</td>
                          <td className="max-w-[220px] px-3.5 py-3.5 text-xs leading-snug text-slate-700">{p.materi}</td>
                          <td className="px-3.5 py-3.5 whitespace-nowrap">
                            <div className="flex flex-col items-start gap-1">
                              <span className="text-xs font-bold text-slate-800">{hadirTotal} hadir</span>
                              {(p.rekap.terlambat > 0 || p.rekap.sakit > 0 || p.rekap.izin > 0 || p.rekap.alfa > 0) && (
                                <div className="flex flex-wrap gap-1 text-[10px] font-semibold">
                                  {p.rekap.terlambat > 0 && (
                                    <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-800">Telat {p.rekap.terlambat}</span>
                                  )}
                                  {p.rekap.sakit > 0 && (
                                    <span className="rounded bg-orange-50 px-1.5 py-0.5 text-orange-800">Sakit {p.rekap.sakit}</span>
                                  )}
                                  {p.rekap.izin > 0 && (
                                    <span className="rounded bg-sky-50 px-1.5 py-0.5 text-sky-800">Izin {p.rekap.izin}</span>
                                  )}
                                  {p.rekap.alfa > 0 && (
                                    <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-700">Alfa {p.rekap.alfa}</span>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-3.5 text-center">
                            <StatusBadge status={p.status} />
                          </td>
                          <td className="px-3.5 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void openDetail(p.id)}
                                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>Detail</span>
                              </button>
                              {isAdmin && (
                                <button
                                  type="button"
                                  aria-label="Hapus pertemuan"
                                  onClick={() =>
                                    setDeleting({
                                      id: p.id,
                                      label: `${p.mata_pelajaran} Kelas ${p.kelas} (Pertemuan ke-${p.pertemuan_ke})`,
                                    })
                                  }
                                  className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination meta={riwayatMeta} onPageChange={setRiwayatPage} />
            </div>
          )}
        </div>
      </div>

      {/* Modal Detail Pertemuan (Read-Only) */}
      <Modal
        open={detailLoading || detail !== null}
        title={detail ? `${detail.mata_pelajaran} — Kelas ${detail.kelas}` : 'Memuat Detail Pertemuan'}
        subtitle={
          detail
            ? `Pertemuan ke-${detail.pertemuan_ke}/${detail.target_pertemuan} · ${detail.hari_label}, ${detail.tanggal} · Guru: ${detail.guru}`
            : undefined
        }
        size="xl"
        onClose={() => {
          setDetail(null)
          setDetailLoading(false)
        }}
      >
        {detailLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat daftar kehadiran santri...</div>
        ) : detail ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p><strong>Materi Pokok:</strong> {detail.materi}</p>
                <StatusBadge status={detail.status} />
              </div>
              {detail.catatan && <p className="mt-1"><strong>Rincian Materi / Catatan:</strong> {detail.catatan}</p>}
              <p className="mt-1 text-slate-500">
                Jadwal: {detail.jam_jadwal} · Aktual: {detail.jam_mulai_aktual || '-'}–{detail.jam_selesai_aktual || '-'}
              </p>
              <p className="mt-1 text-pondok-800">
                <strong>Aturan Scan QR:</strong> Tepat waktu ≤ {detail.batas_tepat_waktu_menit} mnt · Batas Auto-Alfa {detail.batas_alfa_menit} mnt
                {detail.auto_alfa_applied ? ' (Auto-Alfa sudah diterapkan)' : ''}
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-800">Hadir: {detail.stats.hadir}</span>
              <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-800">Telat: {detail.stats.terlambat}</span>
              <span className="rounded-full bg-orange-50 px-2.5 py-1 text-orange-800">Sakit: {detail.stats.sakit}</span>
              <span className="rounded-full bg-sky-50 px-2.5 py-1 text-sky-800">Izin: {detail.stats.izin}</span>
              <span className="rounded-full bg-rose-50 px-2.5 py-1 text-rose-800">Alfa: {detail.stats.alfa}</span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">Belum: {detail.stats.belum}</span>
              <span className="ml-auto font-bold text-pondok-800">{detail.stats.persentase_hadir}% Hadir</span>
            </div>

            {detail.roster.length === 0 ? (
              <EmptyState title="Tidak ada santri pada kelas ini" />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-2.5">NIS</th>
                      <th className="px-4 py-2.5">Nama Santri</th>
                      <th className="px-4 py-2.5">Waktu / Metode</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detail.roster.map((r) => (
                      <tr key={r.santri_id}>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-600">{r.nis}</td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">{r.nama_lengkap}</td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-500">
                          {r.presensi?.waktu_presensi
                            ? `${r.presensi.waktu_presensi} (${r.presensi.metode_presensi.toUpperCase()})`
                            : '-'}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge status={r.presensi?.status ?? 'belum'} />
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-500">{r.presensi?.keterangan || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}
      </Modal>

      {/* Modal Edit Target Pertemuan (Khusus Admin) */}
      <Modal
        open={targetEdit !== null}
        title="Ubah Target Pertemuan Semester"
        subtitle={targetEdit ? `${targetEdit.mata_pelajaran} · Kelas ${targetEdit.kelas}` : undefined}
        size="md"
        onClose={() => setTargetEdit(null)}
      >
        <form onSubmit={(e) => void handleSaveTarget(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Jumlah Target Pertemuan (1 – 64)
            </label>
            <input
              required
              type="number"
              min={1}
              max={64}
              value={targetEdit?.value ?? 16}
              onChange={(e) =>
                setTargetEdit((prev) =>
                  prev ? { ...prev, value: Number(e.target.value) } : null,
                )
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-pondok-600"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Standar: 16 pertemuan untuk jadwal 1×/minggu, atau 32 pertemuan untuk 2×/minggu.
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTargetEdit(null)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={targetSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-pondok-800 px-4 py-2 text-sm font-semibold text-white hover:bg-pondok-900 disabled:opacity-60"
            >
              {targetSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Simpan Target</span>
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Hapus Data Pertemuan?"
        message={`Data ${deleting?.label ?? ''} beserta seluruh catatan kehadiran santri di dalamnya akan dihapus permanen.`}
        loading={deleteLoading}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleting(null)}
      />
    </DashboardLayout>
  )
}
