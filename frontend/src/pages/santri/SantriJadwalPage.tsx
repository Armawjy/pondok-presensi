import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpenCheck, Info, Phone, RefreshCw } from 'lucide-react'
import { EmptyState } from '../../components/ui/EmptyState'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import { extractApiErrorMessage } from '../../services/api'
import { fetchSantriJadwal, type SantriJadwalResponse } from '../../services/santriService'

export function SantriJadwalPage() {
  const [data, setData] = useState<SantriJadwalResponse | null>(null)
  const [semesterId, setSemesterId] = useState<number | undefined>(undefined)
  const [activeGuruId, setActiveGuruId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadData = useCallback(async (semId?: number) => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetchSantriJadwal(semId)
      setData(res)
      if (!semId && res.selected_semester_id) {
        setSemesterId(res.selected_semester_id)
      }
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Gagal memuat jadwal pelajaran.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  return (
    <DashboardLayout
      title="Jadwal Mata Pelajaran"
      subtitle={data?.kelas ? `Jadwal pelajaran untuk kelas ${data.kelas.nama} (${data.kelas.kode})` : 'Jadwal mata pelajaran kelas Anda'}
    >
      {/* Toolbar Semester + Link Berita Acara */}
      <div className="mb-5 flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:items-center">
          <label htmlFor="santri-jadwal-semester" className="hidden text-xs font-semibold text-slate-600 sm:inline">
            Semester:
          </label>
          <select
            id="santri-jadwal-semester"
            value={semesterId ?? ''}
            onChange={(e) => {
              const id = Number(e.target.value)
              setSemesterId(id)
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
            onClick={() => void loadData(semesterId)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Segarkan</span>
          </button>
        </div>

        <Link
          to="/santri/pertemuan"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-pondok-800 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-pondok-900"
        >
          <BookOpenCheck className="h-4 w-4" />
          <span>Berita Acara Pertemuan</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Kartu Tabel Jadwal beraksen atas hijau */}
      <div className="overflow-visible rounded-2xl border border-slate-200 border-t-4 border-t-pondok-700 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-slate-900 sm:text-base">Jadwal Mata Pelajaran</h2>
          {data?.kelas && (
            <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-pondok-800">
              Kelas {data.kelas.nama}
            </span>
          )}
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat jadwal pelajaran...</div>
        ) : error ? (
          <div className="p-6 text-sm text-rose-700">{error}</div>
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            title="Belum ada jadwal pelajaran pada semester ini"
            description="Coba pilih semester lain di dropdown atas atau hubungi admin pondok."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-emerald-200/70 bg-emerald-50/90 text-xs font-bold text-pondok-950">
                  <tr>
                    <th className="w-12 px-4 py-3 text-center">#</th>
                    <th className="px-4 py-3">Hari</th>
                    <th className="px-4 py-3">Jam</th>
                    <th className="px-4 py-3">Mata Pelajaran</th>
                    <th className="px-4 py-3">Kelas</th>
                    <th className="px-4 py-3">Guru Pengajar</th>
                    <th className="px-4 py-3">No. HP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((item, idx) => {
                    const isPopoverOpen = activeGuruId === item.id
                    const initials = (item.guru || 'G')
                      .split(' ')
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((p) => p[0]?.toUpperCase() ?? '')
                      .join('')

                    return (
                      <tr key={item.id} className="hover:bg-emerald-50/30">
                        <td className="px-4 py-3.5 text-center font-medium text-slate-400">{idx + 1}</td>
                        <td className="px-4 py-3.5 font-semibold text-pondok-900 whitespace-nowrap">
                          {item.hari_label}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                          {item.jam_mulai} – {item.jam_selesai}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="font-semibold text-slate-900">{item.mata_pelajaran}</span>
                          <span className="ml-1.5 font-mono text-[11px] text-slate-400">({item.kode_mapel})</span>
                        </td>
                        <td className="px-4 py-3.5 font-medium text-slate-700 whitespace-nowrap">
                          {item.kelas || data.kelas?.nama || '-'}
                        </td>
                        <td className="relative px-4 py-3.5">
                          <div className="group relative inline-block">
                            <button
                              type="button"
                              onClick={() => setActiveGuruId(isPopoverOpen ? null : item.id)}
                              className="text-left font-medium text-slate-800 underline-offset-4 transition hover:text-pondok-800 hover:underline"
                            >
                              {item.guru || '-'}
                            </button>

                            <div
                              className={`absolute bottom-full left-0 z-30 mb-2 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-xl transition ${
                                isPopoverOpen
                                  ? 'pointer-events-auto opacity-100'
                                  : 'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100'
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                {item.guru_foto_url ? (
                                  <img
                                    src={item.guru_foto_url}
                                    alt={item.guru}
                                    className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-pondok-100"
                                  />
                                ) : (
                                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-sm font-bold text-pondok-800 ring-2 ring-emerald-100">
                                    {initials}
                                  </div>
                                )}
                                <div className="min-w-0 text-xs">
                                  <p className="truncate font-bold text-slate-900">{item.guru || '-'}</p>
                                  <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                                    NIP: {item.guru_nip || '-'}
                                  </p>
                                  {item.guru_no_hp && (
                                    <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-pondok-700">
                                      <Phone className="h-3 w-3" />
                                      {item.guru_no_hp}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {item.guru_no_hp || '-'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-xs text-slate-600">
              <Info className="h-4 w-4 shrink-0 text-pondok-700" />
              <span>Sorot atau klik nama guru untuk menampilkan foto dan NIP guru.</span>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  )
}
