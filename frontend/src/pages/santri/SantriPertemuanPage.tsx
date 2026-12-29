import { useCallback, useEffect, useState } from 'react'
import {
  BookOpenCheck,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Megaphone,
  RefreshCw,
} from 'lucide-react'
import { EmptyState } from '../../components/ui/EmptyState'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import { extractApiErrorMessage } from '../../services/api'
import { fetchSantriPertemuan, type SantriPertemuanResponse } from '../../services/pertemuanService'

export function SantriPertemuanPage() {
  const [data, setData] = useState<SantriPertemuanResponse | null>(null)
  const [selectedSemesterId, setSelectedSemesterId] = useState<number | undefined>(undefined)
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadData = useCallback(async (semesterId?: number) => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetchSantriPertemuan(semesterId)
      setData(res)
      if (!semesterId && res.selected_semester_id) {
        setSelectedSemesterId(res.selected_semester_id)
      }
      const defaults: Record<number, boolean> = {}
      res.rekap_mapel.forEach((m, idx) => {
        defaults[m.jadwal_id] = m.pertemuans.length > 0 || idx === 0
      })
      setExpandedIds(defaults)
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Gagal memuat berita acara pertemuan pelajaran.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const toggleCard = (jadwalId: number) => {
    setExpandedIds((prev) => ({ ...prev, [jadwalId]: !prev[jadwalId] }))
  }

  return (
    <DashboardLayout
      title="Berita Acara & Pertemuan Mapel"
      subtitle="Riwayat pertemuan tiap mata pelajaran, materi ajar guru, dan status kehadiran Anda per semester"
    >
      {/* Toolbar Semester */}
      <div className="mb-5 flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:items-center">
          <label htmlFor="santri-pertemuan-semester" className="hidden text-xs font-semibold text-slate-600 sm:inline">
            Semester:
          </label>
          <select
            id="santri-pertemuan-semester"
            value={selectedSemesterId ?? ''}
            onChange={(e) => {
              const id = Number(e.target.value)
              setSelectedSemesterId(id)
              void loadData(id)
            }}
            className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 outline-none focus:border-pondok-600 sm:w-auto sm:px-3 sm:text-sm"
          >
            {data?.semesters.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}{s.is_active ? ' (Aktif)' : ''}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void loadData(selectedSemesterId)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Segarkan</span>
          </button>
        </div>

        {data?.kelas && (
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-pondok-800">
            <BookOpenCheck className="h-3.5 w-3.5" />
            Kelas {data.kelas.nama}
          </span>
        )}
      </div>

      {loading && !data ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Memuat berita acara pertemuan...
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-white p-6 text-sm text-rose-700">{error}</div>
      ) : !data || data.rekap_mapel.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white">
          <EmptyState
            title="Belum ada jadwal atau pertemuan pada semester ini"
            description="Daftar mata pelajaran dan berita acara pertemuan akan muncul setelah jadwal kelas Anda aktif."
          />
        </div>
      ) : (
        <div className="space-y-5">
          {data.rekap_mapel.map((m) => {
            const isOpen = expandedIds[m.jadwal_id] ?? false
            const pctClass =
              m.terlaksana === 0
                ? 'bg-slate-100 text-slate-600'
                : m.persentase_hadir >= 75
                  ? 'bg-emerald-50 text-emerald-800'
                  : m.persentase_hadir >= 50
                    ? 'bg-amber-50 text-amber-800'
                    : 'bg-rose-50 text-rose-700'

            return (
              <section
                key={m.jadwal_id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                {/* Accordion Header */}
                <button
                  type="button"
                  onClick={() => toggleCard(m.jadwal_id)}
                  className="flex w-full items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5 text-left transition hover:bg-emerald-50/40"
                >
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                      Mata Pelajaran : {m.mata_pelajaran}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {m.guru} · {m.hari_label}, {m.jam}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-slate-700 ring-1 ring-slate-200">
                      {m.terlaksana}/{m.target_pertemuan}
                    </span>
                    <span className={`rounded-lg px-2.5 py-1 text-xs font-bold ${pctClass}`}>
                      {m.persentase_hadir}%
                    </span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-500" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="p-4 sm:p-5">
                    {/* Header Info Table (Mirip Berita Acara Referensi) */}
                    <div className="mb-6 overflow-hidden rounded-xl border border-slate-200 text-xs sm:text-sm">
                      <div className="grid grid-cols-1 border-b border-slate-200 sm:grid-cols-12">
                        <div className="bg-emerald-50/90 px-4 py-2 font-semibold text-pondok-950 sm:col-span-3">
                          Mata Pelajaran
                        </div>
                        <div className="px-4 py-2 text-slate-800 sm:col-span-9">
                          <span className="font-mono font-semibold text-pondok-800">{m.kode_mapel}</span> - {m.mata_pelajaran}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 border-b border-slate-200 sm:grid-cols-12">
                        <div className="bg-emerald-50/90 px-4 py-2 font-semibold text-pondok-950 sm:col-span-3">
                          Guru Pengajar
                        </div>
                        <div className="px-4 py-2 text-slate-800 sm:col-span-9">{m.guru}</div>
                      </div>
                      <div className="grid grid-cols-1 border-b border-slate-200 sm:grid-cols-12">
                        <div className="bg-emerald-50/90 px-4 py-2 font-semibold text-pondok-950 sm:col-span-3">
                          Kelas
                        </div>
                        <div className="px-4 py-2 text-slate-800 sm:col-span-9">
                          {data.kelas?.nama ?? '-'} ({m.hari_label}, {m.jam})
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-12">
                        <div className="bg-emerald-50/90 px-4 py-2 font-semibold text-pondok-950 sm:col-span-3">
                          Rekap Kehadiran
                        </div>
                        <div className="flex flex-wrap gap-1.5 px-4 py-2 text-[11px] font-semibold sm:col-span-9">
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-800">Hadir: {m.hadir}</span>
                          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-800">Terlambat: {m.terlambat}</span>
                          <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-orange-800">Sakit: {m.sakit}</span>
                          <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-sky-800">Izin: {m.izin}</span>
                          <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-rose-800">Alfa: {m.alfa}</span>
                        </div>
                      </div>
                    </div>

                    {/* Vertical Timeline Berita Acara Pertemuan */}
                    {m.pertemuans.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center text-xs text-slate-500">
                        Belum ada pertemuan yang dimulai guru untuk mata pelajaran ini pada semester ini.
                      </div>
                    ) : (
                      <div className="relative space-y-5 pl-10">
                        <div className="absolute top-2 bottom-2 left-4 w-0.5 bg-slate-200" aria-hidden="true" />
                        {m.pertemuans.map((p) => {
                          const iconBg =
                            p.status_kehadiran === 'hadir'
                              ? 'bg-emerald-700 text-white'
                              : p.status_kehadiran === 'terlambat'
                                ? 'bg-amber-500 text-white'
                                : p.status_kehadiran === 'izin' || p.status_kehadiran === 'sakit'
                                  ? 'bg-sky-600 text-white'
                                  : p.status_kehadiran === 'alfa'
                                    ? 'bg-rose-600 text-white'
                                    : 'bg-pondok-700 text-white'

                          const confirmBadge =
                            p.status_kehadiran === 'hadir'
                              ? 'bg-emerald-700 text-white'
                              : p.status_kehadiran === 'terlambat'
                                ? 'bg-amber-600 text-white'
                                : p.status_kehadiran === 'sakit'
                                  ? 'bg-orange-600 text-white'
                                  : p.status_kehadiran === 'izin'
                                    ? 'bg-sky-700 text-white'
                                    : p.status_kehadiran === 'alfa'
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-slate-200 text-slate-700'

                          return (
                            <div key={p.id} className="relative rounded-xl border border-slate-200 bg-white shadow-sm">
                              <span
                                className={`absolute top-3 -left-[34px] flex h-7 w-7 items-center justify-center rounded-full shadow-sm ring-4 ring-white ${iconBg}`}
                              >
                                <Megaphone className="h-3.5 w-3.5" />
                              </span>

                              {/* Timeline Card Header */}
                              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/60 px-4 py-2.5">
                                <span className="text-sm font-bold text-pondok-900">
                                  Pertemuan Ke : {p.pertemuan_ke}
                                </span>
                                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                                  <CalendarDays className="h-3.5 w-3.5" />
                                  {p.tanggal_indo}
                                </span>
                              </div>

                              {/* Timeline Card Body */}
                              <div className="space-y-3 px-4 py-3.5 text-xs sm:text-sm">
                                <div>
                                  <p className="text-[11px] font-bold text-slate-500 uppercase">Materi Pokok</p>
                                  <p className="mt-0.5 font-medium text-slate-900">{p.materi}</p>
                                </div>

                                <div>
                                  <p className="text-[11px] font-bold text-slate-500 uppercase">Rincian Materi / Catatan</p>
                                  <p className="mt-0.5 text-slate-700">{p.catatan || '-'}</p>
                                </div>

                                <div>
                                  <p className="text-[11px] font-bold text-slate-500 uppercase">Status Kehadiran</p>
                                  <div className="mt-1 flex flex-wrap items-center gap-2">
                                    <StatusBadge status={p.status_kehadiran} />
                                    {p.waktu_presensi && (
                                      <span className="font-mono text-xs text-slate-600">
                                        Jam scan: {p.waktu_presensi}
                                      </span>
                                    )}
                                    {p.keterangan && (
                                      <span
                                        className={`text-xs ${
                                          p.status_kehadiran === 'terlambat'
                                            ? 'font-semibold text-amber-700'
                                            : p.status_kehadiran === 'alfa'
                                              ? 'font-medium text-rose-600'
                                              : 'text-slate-600'
                                        }`}
                                      >
                                        ({p.keterangan})
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {data.santri && (
                                  <div>
                                    <p className="text-[11px] font-bold text-slate-500 uppercase">Konfirmasi Santri</p>
                                    <span
                                      className={`mt-1 inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-semibold ${confirmBadge}`}
                                    >
                                      {data.santri.nis} - {data.santri.nama_lengkap}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}
    </DashboardLayout>
  )
}
