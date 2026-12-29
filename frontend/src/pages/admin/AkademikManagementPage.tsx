import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { CheckCircle2, Loader2, Plus, Search, Trash2, X } from 'lucide-react'
import { EmptyState } from '../../components/ui/EmptyState'
import { Modal } from '../../components/ui/Modal'
import { Pagination } from '../../components/ui/Pagination'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useToast } from '../../hooks/useToast'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import {
  activateSemester,
  activateTahunAjaran,
  createJadwal,
  createMataPelajaran,
  createTahunAjaran,
  deleteJadwal,
  deleteMataPelajaran,
  fetchAdminLookups,
  listJadwals,
  listMataPelajarans,
  listTahunAjarans,
} from '../../services/adminService'
import { extractApiErrorMessage } from '../../services/api'
import {
  HARI_OPTIONS,
  type AdminLookups,
  type JadwalItem,
  type MataPelajaranItem,
  type PaginationMeta,
  type TahunAjaranItem,
} from '../../types/domain'

export function AkademikManagementPage() {
  const toast = useToast()
  const [tab, setTab] = useState<'mapel' | 'jadwal' | 'ta'>('mapel')
  const [lookups, setLookups] = useState<AdminLookups | null>(null)
  const [mapels, setMapels] = useState<MataPelajaranItem[]>([])
  const [jadwals, setJadwals] = useState<JadwalItem[]>([])
  const [jadwalMeta, setJadwalMeta] = useState<PaginationMeta>({
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
  })
  const [jadwalLoading, setJadwalLoading] = useState(false)
  const [tahunAjarans, setTahunAjarans] = useState<TahunAjaranItem[]>([])

  const [mapelSearch, setMapelSearch] = useState('')
  const [mapelPage, setMapelPage] = useState(1)
  const [mapelPerPage, setMapelPerPage] = useState(10)

  const [jadwalSearch, setJadwalSearch] = useState('')
  const [jadwalHari, setJadwalHari] = useState('')
  const [jadwalKelasId, setJadwalKelasId] = useState('')
  const [jadwalPage, setJadwalPage] = useState(1)
  const [jadwalPerPage, setJadwalPerPage] = useState(10)

  const [mapelModal, setMapelModal] = useState(false)
  const [mapelForm, setMapelForm] = useState({ kode: '', nama: '', deskripsi: '' })

  const [jadwalModal, setJadwalModal] = useState(false)
  const [jadwalForm, setJadwalForm] = useState({
    mata_pelajaran_id: '',
    guru_id: '',
    kelas_id: '',
    tahun_ajaran_id: '',
    semester_id: '',
    hari: 'senin',
    jam_mulai: '08:00',
    jam_selesai: '09:20',
  })

  const [taModal, setTaModal] = useState(false)
  const [taForm, setTaForm] = useState({ nama: '', tanggal_mulai: '', tanggal_selesai: '', is_active: false })
  const [saving, setSaving] = useState(false)

  const loadAll = useCallback(async () => {
    try {
      const [m, t, l] = await Promise.all([
        listMataPelajarans(),
        listTahunAjarans(),
        fetchAdminLookups(),
      ])
      setMapels(m)
      setTahunAjarans(t)
      setLookups(l)
    } catch (err) {
      toast.error('Gagal memuat data akademik', extractApiErrorMessage(err))
    }
  }, [toast])

  const loadJadwals = useCallback(async () => {
    setJadwalLoading(true)
    try {
      const res = await listJadwals({
        page: jadwalPage,
        per_page: jadwalPerPage,
        search: jadwalSearch || undefined,
        hari: jadwalHari || undefined,
        kelas_id: jadwalKelasId || undefined,
      })
      setJadwals(res.data)
      setJadwalMeta(res.meta)
    } catch (err) {
      toast.error('Gagal memuat jadwal pelajaran', extractApiErrorMessage(err))
    } finally {
      setJadwalLoading(false)
    }
  }, [jadwalPage, jadwalPerPage, jadwalSearch, jadwalHari, jadwalKelasId, toast])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  useEffect(() => {
    void loadJadwals()
  }, [loadJadwals])

  const filteredMapels = useMemo(() => {
    const q = mapelSearch.trim().toLowerCase()
    if (!q) return mapels
    return mapels.filter(
      (m) =>
        m.kode.toLowerCase().includes(q) ||
        m.nama.toLowerCase().includes(q) ||
        (m.deskripsi ?? '').toLowerCase().includes(q),
    )
  }, [mapels, mapelSearch])

  const mapelLastPage = Math.max(1, Math.ceil(filteredMapels.length / mapelPerPage))
  const safeMapelPage = Math.min(mapelPage, mapelLastPage)
  const pagedMapels = useMemo(
    () => filteredMapels.slice((safeMapelPage - 1) * mapelPerPage, safeMapelPage * mapelPerPage),
    [filteredMapels, safeMapelPage, mapelPerPage],
  )
  const mapelMeta: PaginationMeta = useMemo(
    () => ({
      current_page: safeMapelPage,
      last_page: mapelLastPage,
      per_page: mapelPerPage,
      total: filteredMapels.length,
    }),
    [safeMapelPage, mapelLastPage, mapelPerPage, filteredMapels.length],
  )

  const submitMapel = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await createMataPelajaran(mapelForm)
      toast.success('Berhasil', 'Mata pelajaran ditambahkan.')
      setMapelModal(false)
      setMapelForm({ kode: '', nama: '', deskripsi: '' })
      void loadAll()
    } catch (err) {
      toast.error('Gagal', extractApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const submitJadwal = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await createJadwal({
        ...jadwalForm,
        mata_pelajaran_id: Number(jadwalForm.mata_pelajaran_id),
        guru_id: Number(jadwalForm.guru_id),
        kelas_id: Number(jadwalForm.kelas_id),
        tahun_ajaran_id: Number(jadwalForm.tahun_ajaran_id),
        semester_id: Number(jadwalForm.semester_id),
      })
      toast.success('Berhasil', 'Jadwal pelajaran ditambahkan.')
      setJadwalModal(false)
      void loadJadwals()
    } catch (err) {
      toast.error('Gagal', extractApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const submitTa = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await createTahunAjaran(taForm)
      toast.success('Berhasil', 'Tahun ajaran ditambahkan.')
      setTaModal(false)
      setTaForm({ nama: '', tanggal_mulai: '', tanggal_selesai: '', is_active: false })
      void loadAll()
    } catch (err) {
      toast.error('Gagal', extractApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const activeSemesters = lookups?.tahun_ajarans.find((t) => String(t.id) === jadwalForm.tahun_ajaran_id)?.semesters ?? []

  return (
    <DashboardLayout
      title="Mata Pelajaran, Jadwal & Tahun Ajaran"
      subtitle="Kelola kurikulum, jadwal pelajaran mingguan, tahun ajaran, dan semester aktif"
    >
      <div className="mb-5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid grid-cols-3 rounded-xl border border-slate-200 bg-white p-1 shadow-sm sm:inline-flex">
          {([
            { id: 'mapel', label: 'Mata Pelajaran' },
            { id: 'jadwal', label: 'Jadwal Pelajaran' },
            { id: 'ta', label: 'Tahun Ajaran & Semester' },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center justify-center rounded-lg px-2 py-1.5 text-center text-[11px] font-semibold leading-tight transition sm:px-3.5 sm:text-xs ${
                tab === t.id ? 'bg-pondok-800 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            if (tab === 'mapel') setMapelModal(true)
            else if (tab === 'jadwal') {
              const activeTa = lookups?.tahun_ajarans.find((t) => t.is_active)
              const activeSem = activeTa?.semesters.find((s) => s.is_active)
              setJadwalForm((prev) => ({
                ...prev,
                tahun_ajaran_id: activeTa ? String(activeTa.id) : '',
                semester_id: activeSem ? String(activeSem.id) : '',
              }))
              setJadwalModal(true)
            } else setTaModal(true)
          }}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-pondok-800 px-4 py-2 text-xs font-semibold text-white hover:bg-pondok-900 sm:w-auto sm:shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>{tab === 'mapel' ? 'Tambah Mapel' : tab === 'jadwal' ? 'Tambah Jadwal' : 'Tambah Tahun Ajaran'}</span>
        </button>
      </div>

      {tab === 'mapel' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {mapels.length > 0 && (
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-slate-200 px-3.5 py-3 sm:flex sm:justify-between sm:px-4">
              <div className="relative min-w-0 sm:max-w-xs sm:flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={mapelSearch}
                  onChange={(e) => {
                    setMapelSearch(e.target.value)
                    setMapelPage(1)
                  }}
                  placeholder="Cari kode atau nama mata pelajaran..."
                  className="w-full rounded-xl border border-slate-300 py-1.5 pr-8 pl-9 text-xs outline-none focus:border-pondok-600"
                />
                {mapelSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setMapelSearch('')
                      setMapelPage(1)
                    }}
                    aria-label="Hapus pencarian"
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5 text-xs text-slate-600">
                <label htmlFor="mapel-per-page" className="hidden sm:inline">Tampilkan</label>
                <select
                  id="mapel-per-page"
                  value={mapelPerPage}
                  onChange={(e) => {
                    setMapelPerPage(Number(e.target.value))
                    setMapelPage(1)
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700"
                >
                  {[10, 25, 50].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
                <span>baris</span>
              </div>
            </div>
          )}

          {pagedMapels.length === 0 ? (
            <EmptyState
              title={mapelSearch ? `Tidak ada hasil untuk "${mapelSearch}"` : 'Belum ada mata pelajaran'}
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                    <tr>
                      <th className="px-5 py-3">Kode</th>
                      <th className="px-4 py-3">Nama Mata Pelajaran</th>
                      <th className="px-4 py-3">Deskripsi</th>
                      <th className="px-5 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedMapels.map((m) => (
                      <tr key={m.id}>
                        <td className="px-5 py-3 font-mono text-xs font-semibold text-pondok-800">{m.kode}</td>
                        <td className="px-4 py-3 font-semibold text-slate-900">{m.nama}</td>
                        <td className="px-4 py-3 text-xs text-slate-500">{m.deskripsi || '-'}</td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await deleteMataPelajaran(m.id)
                                toast.success('Berhasil', 'Mata pelajaran dihapus.')
                                void loadAll()
                              } catch (err) {
                                toast.error('Tidak dapat dihapus', extractApiErrorMessage(err))
                              }
                            }}
                            className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination meta={mapelMeta} onPageChange={setMapelPage} />
            </>
          )}
        </div>
      )}

      {tab === 'jadwal' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 border-t-4 border-t-pondok-700 bg-white shadow-sm">
          <div className="grid grid-cols-2 items-center gap-2 border-b border-slate-200 px-3.5 py-3 sm:px-4 lg:flex lg:items-center lg:gap-2.5">
            <div className="relative min-w-0 lg:max-w-xs lg:flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={jadwalSearch}
                onChange={(e) => {
                  setJadwalSearch(e.target.value)
                  setJadwalPage(1)
                }}
                placeholder="Cari mapel / guru..."
                className="w-full rounded-xl border border-slate-300 py-1.5 pr-8 pl-9 text-xs outline-none focus:border-pondok-600"
              />
              {jadwalSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setJadwalSearch('')
                    setJadwalPage(1)
                  }}
                  aria-label="Hapus pencarian"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <select
              value={jadwalHari}
              onChange={(e) => {
                setJadwalHari(e.target.value)
                setJadwalPage(1)
              }}
              className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs lg:w-auto"
            >
              <option value="">Semua Hari</option>
              {HARI_OPTIONS.map((h) => (
                <option key={h.value} value={h.value}>{h.label}</option>
              ))}
            </select>
            <select
              value={jadwalKelasId}
              onChange={(e) => {
                setJadwalKelasId(e.target.value)
                setJadwalPage(1)
              }}
              className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs lg:w-auto"
            >
              <option value="">Semua Kelas</option>
              {lookups?.kelas.map((k) => (
                <option key={k.id} value={k.id}>{k.nama}</option>
              ))}
            </select>
            <div className="flex items-center justify-end gap-1.5 text-xs text-slate-600 lg:ml-auto lg:shrink-0">
              <label htmlFor="jadwal-per-page" className="hidden sm:inline">Tampilkan</label>
              <select
                id="jadwal-per-page"
                value={jadwalPerPage}
                onChange={(e) => {
                  setJadwalPerPage(Number(e.target.value))
                  setJadwalPage(1)
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700"
              >
                {[10, 20, 50].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
              <span>baris</span>
            </div>
          </div>

          {jadwalLoading ? (
            <div className="p-10 text-center text-sm text-slate-500">Memuat jadwal pelajaran...</div>
          ) : jadwals.length === 0 ? (
            <EmptyState title="Tidak ada jadwal pelajaran sesuai filter" />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-emerald-200/70 bg-emerald-50/80 text-xs font-bold text-pondok-950">
                    <tr>
                      <th className="w-12 px-4 py-3 text-center">#</th>
                      <th className="px-4 py-3">Hari</th>
                      <th className="px-4 py-3">Jam</th>
                      <th className="px-4 py-3">Mata Pelajaran</th>
                      <th className="px-4 py-3">Kelas</th>
                      <th className="px-4 py-3">Semester</th>
                      <th className="px-4 py-3">Guru Pengajar</th>
                      <th className="px-4 py-3">No. HP</th>
                      <th className="px-5 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {jadwals.map((j, idx) => (
                      <tr key={j.id} className="hover:bg-emerald-50/30">
                        <td className="px-4 py-3 text-center font-medium text-slate-400">
                          {(jadwalPage - 1) * jadwalPerPage + idx + 1}
                        </td>
                        <td className="px-4 py-3 font-semibold text-pondok-900 whitespace-nowrap">
                          {j.hari_label}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                          {j.jam_mulai}–{j.jam_selesai}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-slate-900">{j.mata_pelajaran?.nama}</span>
                          {j.mata_pelajaran?.kode && (
                            <span className="ml-1.5 font-mono text-[11px] text-slate-400">({j.mata_pelajaran.kode})</span>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {j.kelas?.nama ? (
                            <span className="font-medium text-slate-800">{j.kelas.nama}</span>
                          ) : (
                            <span className="text-xs italic text-slate-400">Belum ada kelas</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs capitalize text-slate-600 whitespace-nowrap">
                          {j.semester?.nama ?? '-'} {j.tahun_ajaran?.nama ?? ''}
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-xs font-semibold text-slate-800">{j.guru?.nama}</p>
                          <p className="font-mono text-[11px] text-slate-400">NIP {j.guru?.nip || '-'}</p>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {j.guru?.no_hp || '-'}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await deleteJadwal(j.id)
                                toast.success('Berhasil', 'Jadwal dihapus.')
                                void loadJadwals()
                              } catch (err) {
                                toast.error('Gagal', extractApiErrorMessage(err))
                              }
                            }}
                            className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination meta={jadwalMeta} onPageChange={setJadwalPage} />
            </>
          )}
        </div>
      )}

      {tab === 'ta' && (
        <div className="grid gap-4 md:grid-cols-2">
          {tahunAjarans.map((ta) => (
            <div key={ta.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Tahun Ajaran {ta.nama}</h3>
                  <p className="text-xs text-slate-500">{ta.tanggal_mulai.slice(0, 10)} s/d {ta.tanggal_selesai.slice(0, 10)}</p>
                </div>
                <StatusBadge status={ta.is_active ? 'aktif' : 'nonaktif'} />
              </div>

              {!ta.is_active && (
                <button
                  type="button"
                  onClick={async () => {
                    await activateTahunAjaran(ta.id)
                    toast.success('Berhasil', `Tahun ajaran ${ta.nama} diaktifkan.`)
                    void loadAll()
                  }}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-pondok-800 hover:bg-emerald-100"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Aktifkan Tahun Ajaran</span>
                </button>
              )}

              <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                {ta.semesters.map((s) => (
                  <div key={s.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
                    <span className="font-semibold capitalize text-slate-800">Semester {s.nama}</span>
                    {s.is_active ? (
                      <StatusBadge status="aktif" />
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          await activateSemester(s.id)
                          toast.success('Berhasil', `Semester ${s.nama} diaktifkan.`)
                          void loadAll()
                        }}
                        className="font-semibold text-pondok-700 hover:underline"
                      >
                        Aktifkan
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={mapelModal} title="Tambah Mata Pelajaran" size="md" onClose={() => setMapelModal(false)}>
        <form onSubmit={submitMapel} className="space-y-4">
          <input required placeholder="Kode (contoh: NAH)" value={mapelForm.kode} onChange={(e) => setMapelForm({ ...mapelForm, kode: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input required placeholder="Nama Mata Pelajaran" value={mapelForm.nama} onChange={(e) => setMapelForm({ ...mapelForm, nama: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <textarea placeholder="Deskripsi (opsional)" value={mapelForm.deskripsi} onChange={(e) => setMapelForm({ ...mapelForm, deskripsi: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" rows={3} />
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-pondok-800 px-4 py-2 text-sm font-semibold text-white">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Simpan</span>
          </button>
        </form>
      </Modal>

      <Modal open={jadwalModal} title="Tambah Jadwal Pelajaran" onClose={() => setJadwalModal(false)}>
        <form onSubmit={submitJadwal} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <select required value={jadwalForm.kelas_id} onChange={(e) => setJadwalForm({ ...jadwalForm, kelas_id: e.target.value })} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="">Pilih Kelas</option>
              {lookups?.kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
            </select>
            <select required value={jadwalForm.mata_pelajaran_id} onChange={(e) => setJadwalForm({ ...jadwalForm, mata_pelajaran_id: e.target.value })} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="">Pilih Mata Pelajaran</option>
              {lookups?.mata_pelajarans.map((m) => <option key={m.id} value={m.id}>{m.nama}</option>)}
            </select>
            <select required value={jadwalForm.guru_id} onChange={(e) => setJadwalForm({ ...jadwalForm, guru_id: e.target.value })} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="">Pilih Guru</option>
              {lookups?.gurus.map((g) => <option key={g.id} value={g.id}>{g.nama}</option>)}
            </select>
            <select required value={jadwalForm.hari} onChange={(e) => setJadwalForm({ ...jadwalForm, hari: e.target.value })} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
              {HARI_OPTIONS.map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
            </select>
            <select required value={jadwalForm.tahun_ajaran_id} onChange={(e) => setJadwalForm({ ...jadwalForm, tahun_ajaran_id: e.target.value, semester_id: '' })} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="">Tahun Ajaran</option>
              {lookups?.tahun_ajarans.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}
            </select>
            <select required value={jadwalForm.semester_id} onChange={(e) => setJadwalForm({ ...jadwalForm, semester_id: e.target.value })} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="">Semester</option>
              {activeSemesters.map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}
            </select>
            <input required type="time" value={jadwalForm.jam_mulai} onChange={(e) => setJadwalForm({ ...jadwalForm, jam_mulai: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input required type="time" value={jadwalForm.jam_selesai} onChange={(e) => setJadwalForm({ ...jadwalForm, jam_selesai: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-pondok-800 px-4 py-2 text-sm font-semibold text-white">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Simpan Jadwal</span>
          </button>
        </form>
      </Modal>

      <Modal open={taModal} title="Tambah Tahun Ajaran" size="md" onClose={() => setTaModal(false)}>
        <form onSubmit={submitTa} className="space-y-4">
          <input required placeholder="Nama (contoh: 2027/2028)" value={taForm.nama} onChange={(e) => setTaForm({ ...taForm, nama: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Tanggal Mulai</label>
              <input required type="date" value={taForm.tanggal_mulai} onChange={(e) => setTaForm({ ...taForm, tanggal_mulai: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Tanggal Selesai</label>
              <input required type="date" value={taForm.tanggal_selesai} onChange={(e) => setTaForm({ ...taForm, tanggal_selesai: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-pondok-800 px-4 py-2 text-sm font-semibold text-white">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Simpan</span>
          </button>
        </form>
      </Modal>
    </DashboardLayout>
  )
}
