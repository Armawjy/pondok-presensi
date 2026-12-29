import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import {
  AlertTriangle,
  BookOpenCheck,
  Camera,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  LayoutGrid,
  Loader2,
  Play,
  QrCode,
  RefreshCw,
  Save,
  Square,
  Table2,
  UserX,
  X,
} from 'lucide-react'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { EmptyState } from '../../components/ui/EmptyState'
import { Modal } from '../../components/ui/Modal'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useToast } from '../../hooks/useToast'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import { extractApiErrorMessage } from '../../services/api'
import {
  createGuruPertemuan,
  fetchGuruPertemuanDetail,
  fetchGuruPertemuanOverview,
  hadirSemuaPertemuan,
  manualPertemuanInput,
  scanPertemuanQr,
  tandaiAlfaPertemuan,
  updateGuruPertemuan,
  type GuruPertemuanJadwal,
  type GuruPertemuanOverview,
  type PertemuanDetail,
  type PresensiPertemuanStatus,
} from '../../services/pertemuanService'

const STATUS_BUTTONS: Array<{
  value: PresensiPertemuanStatus
  short: string
  label: string
  activeClass: string
}> = [
  { value: 'hadir', short: 'H', label: 'Hadir', activeClass: 'bg-emerald-700 text-white border-emerald-700' },
  { value: 'terlambat', short: 'T', label: 'Terlambat', activeClass: 'bg-amber-500 text-white border-amber-500' },
  { value: 'sakit', short: 'S', label: 'Sakit', activeClass: 'bg-orange-500 text-white border-orange-500' },
  { value: 'izin', short: 'I', label: 'Izin', activeClass: 'bg-sky-600 text-white border-sky-600' },
  { value: 'alfa', short: 'A', label: 'Alfa', activeClass: 'bg-rose-600 text-white border-rose-600' },
]

function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
}

export function GuruPertemuanPage() {
  const toast = useToast()
  const scannerRef = useRef<Html5Qrcode | null>(null)
  const scanLockRef = useRef(false)
  const detailRef = useRef<HTMLDivElement | null>(null)
  const autoAlfaTriggeredRef = useRef<number | null>(null)
  const serverOffsetMsRef = useRef(0)

  const [overview, setOverview] = useState<GuruPertemuanOverview | null>(null)
  const [selectedSemesterId, setSelectedSemesterId] = useState<number | undefined>(undefined)
  const [jadwalView, setJadwalView] = useState<'cards' | 'table'>('cards')
  const [loading, setLoading] = useState(true)

  const [startTarget, setStartTarget] = useState<GuruPertemuanJadwal | null>(null)
  const [startForm, setStartForm] = useState({
    tanggal: new Date().toISOString().slice(0, 10),
    materi: '',
    catatan: '',
    batas_tepat_waktu_menit: 2,
    batas_alfa_menit: 5,
  })
  const [starting, setStarting] = useState(false)

  const [detail, setDetail] = useState<PertemuanDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [editMateri, setEditMateri] = useState('')
  const [editCatatan, setEditCatatan] = useState('')
  const [savingJournal, setSavingJournal] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [bulkHadirLoading, setBulkHadirLoading] = useState(false)
  const [bulkAlfaOpen, setBulkAlfaOpen] = useState(false)
  const [bulkAlfaLoading, setBulkAlfaLoading] = useState(false)
  const [rowSavingId, setRowSavingId] = useState<number | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())

  const [qrOpen, setQrOpen] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [tokenInput, setTokenInput] = useState('')
  const [scanError, setScanError] = useState<string | null>(null)

  const applyDetail = useCallback((res: PertemuanDetail) => {
    const serverTime = Date.parse(res.server_now)
    if (!Number.isNaN(serverTime)) {
      serverOffsetMsRef.current = serverTime - Date.now()
    }
    setDetail(res)
    setNowMs(Date.now() + serverOffsetMsRef.current)
  }, [])

  const stopScanner = useCallback(async () => {
    const inst = scannerRef.current
    scannerRef.current = null
    if (inst) {
      try {
        if (inst.isScanning) await inst.stop()
        inst.clear()
      } catch {
        // ignore cleanup error
      }
    }
    setScanning(false)
  }, [])

  const loadOverview = useCallback(
    async (semesterId?: number) => {
      setLoading(true)
      try {
        const res = await fetchGuruPertemuanOverview(
          semesterId ? { semester_id: semesterId } : undefined,
        )
        setOverview(res)
        if (!semesterId && res.selected_semester_id) {
          setSelectedSemesterId(res.selected_semester_id)
        }
      } catch (err) {
        toast.error('Gagal memuat pertemuan kelas', extractApiErrorMessage(err))
      } finally {
        setLoading(false)
      }
    },
    [toast],
  )

  useEffect(() => {
    void loadOverview()
    return () => {
      void stopScanner()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const refreshDetailSilently = useCallback(
    async (id: number) => {
      try {
        const res = await fetchGuruPertemuanDetail(id)
        applyDetail(res)
      } catch {
        // ignore silent refresh error
      }
    },
    [applyDetail],
  )

  // Real-time countdown ticker for active scan window (auto-alfa after 5 minutes)
  useEffect(() => {
    if (!detail || detail.auto_alfa_applied || !detail.batas_alfa_at) return

    const timer = window.setInterval(() => {
      const currentServerMs = Date.now() + serverOffsetMsRef.current
      setNowMs(currentServerMs)
      const deadlineMs = Date.parse(detail.batas_alfa_at!)
      if (!Number.isNaN(deadlineMs) && currentServerMs >= deadlineMs) {
        if (autoAlfaTriggeredRef.current !== detail.id) {
          autoAlfaTriggeredRef.current = detail.id
          void stopScanner()
          void refreshDetailSilently(detail.id).then(() => {
            void loadOverview(selectedSemesterId)
            toast.info(
              'Batas Waktu Scan Berakhir',
              `Batas ${detail.batas_alfa_menit} menit telah habis. Santri yang belum scan otomatis tercatat ALFA.`,
            )
          })
        }
      }
    }, 1000)

    return () => window.clearInterval(timer)
  }, [detail, loadOverview, refreshDetailSilently, selectedSemesterId, stopScanner, toast])

  const openDetail = useCallback(
    async (id: number) => {
      await stopScanner()
      autoAlfaTriggeredRef.current = null
      setScanError(null)
      setDetailLoading(true)
      try {
        const res = await fetchGuruPertemuanDetail(id)
        applyDetail(res)
        setEditMateri(res.materi)
        setEditCatatan(res.catatan ?? '')
        const stillOpen =
          !res.auto_alfa_applied &&
          res.batas_alfa_at !== null &&
          Date.parse(res.batas_alfa_at) > Date.parse(res.server_now)
        setQrOpen(stillOpen)
        setTimeout(() => {
          detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }, 50)
      } catch (err) {
        toast.error('Gagal membuka pertemuan', extractApiErrorMessage(err))
      } finally {
        setDetailLoading(false)
      }
    },
    [applyDetail, stopScanner, toast],
  )

  const handleCloseDetail = async () => {
    await stopScanner()
    setQrOpen(false)
    setDetail(null)
  }

  const handleOpenStartModal = (jadwal: GuruPertemuanJadwal) => {
    setStartTarget(jadwal)
    setStartForm({
      tanggal: overview?.hari_ini ?? new Date().toISOString().slice(0, 10),
      materi: '',
      catatan: '',
      batas_tepat_waktu_menit: 2,
      batas_alfa_menit: 5,
    })
  }

  const handleStartSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!startTarget) return
    setStarting(true)
    try {
      const res = await createGuruPertemuan({
        jadwal_id: startTarget.id,
        tanggal: startForm.tanggal,
        materi: startForm.materi,
        catatan: startForm.catatan || undefined,
        batas_tepat_waktu_menit: startForm.batas_tepat_waktu_menit,
        batas_alfa_menit: startForm.batas_alfa_menit,
      })
      toast.success('Pertemuan Dimulai', res.message)
      autoAlfaTriggeredRef.current = null
      setStartTarget(null)
      applyDetail(res.data)
      setEditMateri(res.data.materi)
      setEditCatatan(res.data.catatan ?? '')
      setQrOpen(true)
      void loadOverview(selectedSemesterId)
      setTimeout(() => {
        detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 60)
    } catch (err) {
      toast.error('Gagal memulai pertemuan', extractApiErrorMessage(err))
    } finally {
      setStarting(false)
    }
  }

  const handleSaveJournal = async (e: FormEvent) => {
    e.preventDefault()
    if (!detail) return
    setSavingJournal(true)
    try {
      const res = await updateGuruPertemuan(detail.id, {
        materi: editMateri,
        catatan: editCatatan || null,
      })
      applyDetail(res.data)
      toast.success('Tersimpan', res.message)
      void loadOverview(selectedSemesterId)
    } catch (err) {
      toast.error('Gagal menyimpan jurnal', extractApiErrorMessage(err))
    } finally {
      setSavingJournal(false)
    }
  }

  const handleFinish = async () => {
    if (!detail) return
    setFinishing(true)
    try {
      const res = await updateGuruPertemuan(detail.id, {
        materi: editMateri || detail.materi,
        catatan: editCatatan || null,
        status: 'selesai',
      })
      applyDetail(res.data)
      await stopScanner()
      setQrOpen(false)
      toast.success('Pertemuan Selesai', res.message)
      void loadOverview(selectedSemesterId)
    } catch (err) {
      toast.error('Gagal menyelesaikan pertemuan', extractApiErrorMessage(err))
    } finally {
      setFinishing(false)
    }
  }

  const handleManualStatus = async (santriId: number, status: PresensiPertemuanStatus) => {
    if (!detail) return
    setRowSavingId(santriId)
    try {
      const res = await manualPertemuanInput(detail.id, { santri_id: santriId, status })
      toast.success('Presensi Tersimpan', res.message)
      await refreshDetailSilently(detail.id)
      void loadOverview(selectedSemesterId)
    } catch (err) {
      toast.error('Gagal menyimpan presensi', extractApiErrorMessage(err))
    } finally {
      setRowSavingId(null)
    }
  }

  const handleHadirSemua = async () => {
    if (!detail) return
    setBulkHadirLoading(true)
    try {
      const res = await hadirSemuaPertemuan(detail.id)
      applyDetail(res.data)
      toast.success('Berhasil', res.message)
      void loadOverview(selectedSemesterId)
    } catch (err) {
      toast.error('Gagal', extractApiErrorMessage(err))
    } finally {
      setBulkHadirLoading(false)
    }
  }

  const handleTandaiAlfa = async () => {
    if (!detail) return
    setBulkAlfaLoading(true)
    try {
      const res = await tandaiAlfaPertemuan(detail.id)
      applyDetail(res.data)
      setBulkAlfaOpen(false)
      toast.success('Berhasil', res.message)
      void loadOverview(selectedSemesterId)
    } catch (err) {
      toast.error('Gagal', extractApiErrorMessage(err))
    } finally {
      setBulkAlfaLoading(false)
    }
  }

  const handleScanToken = useCallback(
    async (rawToken: string) => {
      const token = rawToken.trim()
      if (!token || !detail || scanLockRef.current) return
      scanLockRef.current = true
      setScanError(null)
      try {
        const res = await scanPertemuanQr(detail.id, token)
        toast.success('QR Valid', res.message)
        setTokenInput('')
        await refreshDetailSilently(detail.id)
        void loadOverview(selectedSemesterId)
      } catch (err) {
        const msg = extractApiErrorMessage(err)
        setScanError(msg)
        toast.error('Scan Gagal', msg)
      } finally {
        setTimeout(() => {
          scanLockRef.current = false
        }, 1200)
      }
    },
    [detail, loadOverview, refreshDetailSilently, selectedSemesterId, toast],
  )

  const handleScanRef = useRef(handleScanToken)
  handleScanRef.current = handleScanToken

  const startScanner = async () => {
    setScanError(null)
    await stopScanner()
    try {
      const inst = new Html5Qrcode('pertemuan-qr-reader')
      scannerRef.current = inst
      setScanning(true)
      await inst.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 200, height: 200 } },
        (decoded) => {
          void handleScanRef.current(decoded)
        },
        () => {},
      )
    } catch (err) {
      setScanning(false)
      setScanError(`Gagal membuka kamera: ${err instanceof Error ? err.message : 'Izin kamera ditolak'}`)
    }
  }

  const toggleQrPanel = async () => {
    if (qrOpen) {
      await stopScanner()
      setQrOpen(false)
    } else {
      setQrOpen(true)
      setScanError(null)
    }
  }

  // Countdown calculations
  const deadlineMs = detail?.batas_alfa_at ? Date.parse(detail.batas_alfa_at) : NaN
  const onTimeMs = detail?.batas_tepat_waktu_at ? Date.parse(detail.batas_tepat_waktu_at) : NaN
  const remainingAlfaSec = !Number.isNaN(deadlineMs) ? Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000)) : 0
  const remainingOnTimeSec = !Number.isNaN(onTimeMs) ? Math.max(0, Math.ceil((onTimeMs - nowMs) / 1000)) : 0
  const isWindowOpen = Boolean(detail && !detail.auto_alfa_applied && !Number.isNaN(deadlineMs) && remainingAlfaSec > 0)
  const isLatePhase = isWindowOpen && !Number.isNaN(onTimeMs) && remainingOnTimeSec <= 0

  return (
    <DashboardLayout
      title="Pertemuan Kelas & Jurnal Mengajar"
      subtitle="Catat pertemuan per mata pelajaran tiap semester (Ganjil/Genap), scan QR santri, dan auto-alfa otomatis"
    >
      {/* Toolbar Semester */}
      <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:flex sm:justify-between sm:p-4">
        <div className="flex min-w-0 items-center gap-2">
          <label htmlFor="guru-pertemuan-semester" className="hidden text-xs font-semibold text-slate-600 sm:inline">
            Semester:
          </label>
          <select
            id="guru-pertemuan-semester"
            value={selectedSemesterId ?? ''}
            onChange={(e) => {
              const id = Number(e.target.value)
              setSelectedSemesterId(id)
              void loadOverview(id)
            }}
            className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 outline-none focus:border-pondok-600 sm:w-auto sm:px-3 sm:text-sm"
          >
            {overview?.semesters.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}{s.is_active ? ' (Aktif)' : ''}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => void loadOverview(selectedSemesterId)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:px-4"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Segarkan</span>
        </button>
      </div>

      {/* Bagian 1: Daftar Jadwal Mengajar */}
      <section className="mb-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Jadwal Mengajar & Progres Semester</h2>
            {overview && (
              <span className="text-xs text-slate-500">
                {overview.hari_ini_label}, {overview.hari_ini}
              </span>
            )}
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 shadow-sm">
            <button
              type="button"
              onClick={() => setJadwalView('cards')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                jadwalView === 'cards' ? 'bg-pondok-800 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Kartu</span>
            </button>
            <button
              type="button"
              onClick={() => setJadwalView('table')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                jadwalView === 'table' ? 'bg-pondok-800 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>Tabel</span>
            </button>
          </div>
        </div>

        {loading && !overview ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Memuat jadwal mengajar...
          </div>
        ) : !overview || overview.jadwals.length === 0 ? (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <EmptyState
              title="Belum ada jadwal mengajar aktif pada semester ini"
              description={
                (overview?.other_semester_jadwal_count ?? 0) > 0
                  ? `Ditemukan ${overview?.other_semester_jadwal_count} jadwal Anda di semester lain. Silakan pilih semester di dropdown atas atau minta Admin menambahkan jadwal di semester aktif.`
                  : 'Hubungi administrator untuk menambahkan jadwal mata pelajaran Anda pada semester ini di menu Mapel & Jadwal.'
              }
            />
          </div>
        ) : jadwalView === 'table' ? (
          <div className="overflow-hidden rounded-2xl border border-slate-200 border-t-4 border-t-pondok-700 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-emerald-200/70 bg-emerald-50/90 text-xs font-bold text-pondok-950">
                  <tr>
                    <th className="w-12 px-4 py-3 text-center">#</th>
                    <th className="px-4 py-3">Hari</th>
                    <th className="px-4 py-3">Jam</th>
                    <th className="px-4 py-3">Mata Pelajaran</th>
                    <th className="px-4 py-3">Kelas & Santri</th>
                    <th className="px-4 py-3">Progres</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {overview.jadwals.map((j, idx) => (
                    <tr key={j.id} className="hover:bg-emerald-50/30">
                      <td className="px-4 py-3 text-center font-medium text-slate-400">{idx + 1}</td>
                      <td className="px-4 py-3 font-semibold text-pondok-900 whitespace-nowrap">{j.hari_label}</td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                        {j.jam_mulai}–{j.jam_selesai}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-slate-900">{j.mata_pelajaran}</span>
                        <span className="ml-1.5 font-mono text-[11px] text-slate-400">({j.kode_mapel})</span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-medium text-slate-800">{j.kelas}</p>
                        {j.jumlah_santri !== undefined && (
                          <p className="text-[11px] text-slate-500">{j.jumlah_santri} santri aktif</p>
                        )}
                      </td>
                      <td className="px-4 py-3 min-w-[140px]">
                        <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                          <span>{j.terlaksana_count}/{j.target_pertemuan}</span>
                          <span className="text-pondok-700">{j.progres_persen}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-pondok-600"
                            style={{ width: `${Math.min(100, j.progres_persen)}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {j.today_pertemuan_id ? (
                          <button
                            type="button"
                            onClick={() => void openDetail(j.today_pertemuan_id!)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-pondok-700 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-pondok-900 hover:bg-emerald-100"
                          >
                            <BookOpenCheck className="h-3.5 w-3.5" />
                            <span>Buka Hari Ini</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenStartModal(j)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-pondok-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-pondok-900"
                          >
                            <Play className="h-3 w-3" />
                            <span>Mulai</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {overview.jadwals.map((j) => (
              <div
                key={j.id}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-pondok-300"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] font-semibold text-pondok-700">{j.kode_mapel}</span>
                    <h3 className="truncate text-base font-bold text-slate-900">{j.mata_pelajaran}</h3>
                    <p className="text-xs font-medium text-slate-600">
                      Kelas {j.kelas}{j.jumlah_santri !== undefined ? ` · ${j.jumlah_santri} santri` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-pondok-800">
                    {j.terlaksana_count}/{j.target_pertemuan}
                  </span>
                </div>

                <p className="mt-2.5 text-xs text-slate-500">
                  {j.hari_label} · <span className="font-mono font-semibold text-slate-700">{j.jam_mulai}–{j.jam_selesai}</span>
                </p>

                <div className="mt-3">
                  <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-500">
                    <span>Progres pertemuan</span>
                    <span className="font-semibold text-pondok-800">{j.progres_persen}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-pondok-600 transition-all"
                      style={{ width: `${Math.min(100, j.progres_persen)}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 pt-1">
                  {j.today_pertemuan_id ? (
                    <button
                      type="button"
                      onClick={() => void openDetail(j.today_pertemuan_id!)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-pondok-700 bg-emerald-50 px-4 py-2 text-xs font-semibold text-pondok-900 transition hover:bg-emerald-100"
                    >
                      <BookOpenCheck className="h-4 w-4" />
                      <span>Buka Pertemuan Hari Ini</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleOpenStartModal(j)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-pondok-800 px-4 py-2 text-xs font-semibold text-white transition hover:bg-pondok-900"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Mulai Pertemuan</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bagian 2: Panel Detail Pertemuan Aktif */}
      <div ref={detailRef}>
        {detailLoading && (
          <div className="mb-6 rounded-2xl border border-emerald-200 bg-white p-8 text-center text-sm text-slate-500">
            Memuat detail pertemuan...
          </div>
        )}

        {detail && !detailLoading && (
          <section className="mb-6 overflow-hidden rounded-2xl border-2 border-pondok-600/30 bg-white shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 bg-emerald-50/70 px-5 py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-pondok-950">
                    {detail.mata_pelajaran} — Kelas {detail.kelas}
                  </h2>
                  <StatusBadge status={detail.status} />
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Pertemuan <strong>ke-{detail.pertemuan_ke}</strong> dari {detail.target_pertemuan} · Semester {detail.semester} ({detail.tahun_ajaran})
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {detail.hari_label}, {detail.tanggal} · Jadwal {detail.jam_jadwal}
                  {detail.jam_mulai_aktual ? ` · Aktual ${detail.jam_mulai_aktual}–${detail.jam_selesai_aktual ?? 'Sekarang'}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCloseDetail()}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                <X className="h-3.5 w-3.5" />
                <span>Tutup</span>
              </button>
            </div>

            <div className="space-y-5 p-5">
              {/* Countdown Banner Auto-Alfa 5 Menit */}
              {isWindowOpen ? (
                <div
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                    isLatePhase
                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                      : 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {isLatePhase ? (
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                    ) : (
                      <Clock className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                    )}
                    <div className="text-xs">
                      <p className="font-bold">
                        {isLatePhase
                          ? 'Masa TERLAMBAT — Scan QR sekarang tercatat Terlambat!'
                          : `Masa Tepat Waktu (${detail.batas_tepat_waktu_menit} menit pertama) — Scan QR tercatat HADIR`}
                      </p>
                      <p className="mt-0.5 opacity-85">
                        {isLatePhase
                          ? `Santri yang belum scan saat hitung mundur selesai otomatis tercatat ALFA (kecuali Izin/Sakit disetujui).`
                          : `Sisa tepat waktu: ${formatCountdown(remainingOnTimeSec)}. Setelah ${detail.batas_alfa_menit} menit, santri yang belum scan otomatis ALFA.`}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 rounded-xl bg-white px-3.5 py-2 text-center shadow-sm">
                    <p className="text-[10px] font-semibold text-slate-500 uppercase">Batas Auto-Alfa</p>
                    <p className={`font-mono text-lg font-extrabold ${isLatePhase ? 'text-amber-700' : 'text-pondok-800'}`}>
                      {formatCountdown(remainingAlfaSec)}
                    </p>
                  </div>
                </div>
              ) : detail.auto_alfa_applied ? (
                <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
                  <UserX className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>
                    Batas waktu scan QR (<strong>{detail.batas_alfa_menit} menit</strong>) telah berakhir. Santri yang tidak scan (tanpa izin disetujui) telah otomatis tercatat <strong>ALFA</strong>. Guru tetap dapat mengubah status secara manual bila ada keterangan izin.
                  </span>
                </div>
              ) : null}

              {/* Form Jurnal */}
              <form onSubmit={(e) => void handleSaveJournal(e)} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 md:grid-cols-12">
                <div className="md:col-span-5">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Materi Pokok</label>
                  <input
                    required
                    type="text"
                    value={editMateri}
                    onChange={(e) => setEditMateri(e.target.value)}
                    placeholder="Contoh: Bab 2 Thaharah & Wudhu"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-pondok-600"
                  />
                </div>
                <div className="md:col-span-4">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Rincian Materi / Catatan</label>
                  <input
                    type="text"
                    value={editCatatan}
                    onChange={(e) => setEditCatatan(e.target.value)}
                    placeholder="Rincian sub-bab atau tugas..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-pondok-600"
                  />
                </div>
                <div className="grid grid-cols-2 items-end gap-2 md:col-span-3 md:flex md:justify-end">
                  <button
                    type="submit"
                    disabled={savingJournal}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-pondok-700 bg-white px-3 py-2 text-xs font-semibold text-pondok-900 hover:bg-emerald-50 disabled:opacity-60"
                  >
                    {savingJournal ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                    <span>Simpan</span>
                  </button>
                  {detail.status === 'berlangsung' && (
                    <button
                      type="button"
                      disabled={finishing}
                      onClick={() => void handleFinish()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-pondok-800 px-3 py-2 text-xs font-semibold text-white hover:bg-pondok-900 disabled:opacity-60"
                    >
                      {finishing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                      <span>Selesaikan</span>
                    </button>
                  )}
                </div>
              </form>

              {/* Statistik Presensi */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                  <div className="flex flex-wrap gap-1.5">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-800">Hadir: {detail.stats.hadir}</span>
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-800">Telat: {detail.stats.terlambat}</span>
                    <span className="rounded-full bg-orange-50 px-2.5 py-1 text-orange-800">Sakit: {detail.stats.sakit}</span>
                    <span className="rounded-full bg-sky-50 px-2.5 py-1 text-sky-800">Izin: {detail.stats.izin}</span>
                    <span className="rounded-full bg-rose-50 px-2.5 py-1 text-rose-800">Alfa: {detail.stats.alfa}</span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">Belum: {detail.stats.belum}</span>
                  </div>
                  <span className="text-sm font-bold text-pondok-800">{detail.stats.persentase_hadir}% Hadir</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-pondok-600 transition-all"
                    style={{ width: `${Math.min(100, detail.stats.persentase_hadir)}%` }}
                  />
                </div>
              </div>

              {/* Tombol Aksi Cepat */}
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  onClick={() => void toggleQrPanel()}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    qrOpen
                      ? 'border border-pondok-800 bg-emerald-50 text-pondok-900'
                      : 'bg-pondok-800 text-white hover:bg-pondok-900'
                  }`}
                >
                  <QrCode className="h-3.5 w-3.5" />
                  <span>{qrOpen ? 'Tutup Scan QR' : 'Scan QR Santri'}</span>
                </button>
                <button
                  type="button"
                  disabled={bulkHadirLoading || detail.stats.belum === 0}
                  onClick={() => void handleHadirSemua()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {bulkHadirLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCheck className="h-3.5 w-3.5" />}
                  <span>Hadir Semua</span>
                </button>
                {detail.stats.belum > 0 && (
                  <button
                    type="button"
                    onClick={() => setBulkAlfaOpen(true)}
                    className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 sm:col-span-1"
                  >
                    <UserX className="h-3.5 w-3.5" />
                    <span>Tandai Belum → Alfa ({detail.stats.belum})</span>
                  </button>
                )}
              </div>

              {/* Area Scan QR */}
              {qrOpen && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-pondok-950">Pemindai Barcode / QR Presensi Kelas</p>
                    {!scanning ? (
                      <button
                        type="button"
                        onClick={() => void startScanner()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-pondok-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-pondok-900"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        <span>Mulai Kamera</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void stopScanner()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        <Square className="h-3 w-3" />
                        <span>Hentikan</span>
                      </button>
                    )}
                  </div>
                  <div
                    id="pertemuan-qr-reader"
                    className="mx-auto max-w-sm overflow-hidden rounded-xl border border-slate-200 bg-white"
                  />
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      void handleScanToken(tokenInput)
                    }}
                    className="mt-3 flex gap-2"
                  >
                    <input
                      type="text"
                      value={tokenInput}
                      onChange={(e) => setTokenInput(e.target.value)}
                      placeholder="Atau tempel token QR santri untuk uji cepat..."
                      className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-pondok-600"
                    />
                    <button
                      type="submit"
                      className="shrink-0 rounded-xl bg-pondok-800 px-4 py-2 text-xs font-semibold text-white hover:bg-pondok-900"
                    >
                      Scan / Catat
                    </button>
                  </form>
                  {scanError && (
                    <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                      {scanError}
                    </div>
                  )}
                </div>
              )}

              {/* Daftar Roster Santri */}
              {detail.roster.length === 0 ? (
                <EmptyState title="Belum ada santri aktif pada kelas ini" />
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                      <tr>
                        <th className="px-4 py-3">Santri</th>
                        <th className="px-3 py-3">Status & Jam Scan</th>
                        <th className="px-4 py-3 text-right">Presensi Cepat (H / T / S / I / A)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {detail.roster.map((row) => {
                        const cur = row.presensi?.status
                        return (
                          <tr key={row.santri_id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3">
                              <p className="font-semibold text-slate-900">{row.nama_lengkap}</p>
                              <p className="font-mono text-[11px] text-slate-500">{row.nis}</p>
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex flex-col items-start gap-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <StatusBadge status={cur ?? 'belum'} />
                                  {row.presensi?.waktu_presensi && (
                                    <span className="font-mono text-[11px] text-slate-600">
                                      {row.presensi.waktu_presensi} ({row.presensi.metode_presensi.toUpperCase()})
                                    </span>
                                  )}
                                </div>
                                {row.presensi?.keterangan && (
                                  <span
                                    className={`text-[11px] ${
                                      cur === 'terlambat'
                                        ? 'font-medium text-amber-700'
                                        : cur === 'alfa'
                                          ? 'text-rose-600'
                                          : cur === 'izin' || cur === 'sakit'
                                            ? 'text-sky-700'
                                            : 'text-slate-500'
                                    }`}
                                  >
                                    {row.presensi.keterangan}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex justify-end gap-1">
                                {STATUS_BUTTONS.map((btn) => {
                                  const isActive = cur === btn.value
                                  return (
                                    <button
                                      key={btn.value}
                                      type="button"
                                      title={btn.label}
                                      disabled={rowSavingId === row.santri_id}
                                      onClick={() => void handleManualStatus(row.santri_id, btn.value)}
                                      className={`flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-bold transition disabled:opacity-50 ${
                                        isActive
                                          ? btn.activeClass
                                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                                      }`}
                                    >
                                      {btn.short}
                                    </button>
                                  )
                                })}
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {/* Bagian 3: Riwayat Pertemuan */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
          <ClipboardList className="h-4 w-4 text-pondok-700" />
          <h2 className="text-sm font-bold text-slate-900">Riwayat Pertemuan Semester Ini</h2>
        </div>

        {!overview || overview.pertemuans.length === 0 ? (
          <EmptyState
            title="Belum ada riwayat pertemuan"
            description="Klik 'Mulai Pertemuan' pada kartu jadwal mengajar di atas untuk mencatat pertemuan pertama."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-4 py-3">Pert.</th>
                  <th className="px-4 py-3">Mapel & Kelas</th>
                  <th className="px-4 py-3">Materi</th>
                  <th className="px-4 py-3">Rekap (H/T/S/I/A)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.pertemuans.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-medium text-slate-900 whitespace-nowrap">{p.tanggal}</td>
                    <td className="px-4 py-3 font-semibold text-pondok-800 whitespace-nowrap">
                      Ke-{p.pertemuan_ke}/{p.target_pertemuan}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{p.mata_pelajaran}</p>
                      <p className="text-xs text-slate-500">Kelas {p.kelas}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{p.materi}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {p.rekap.hadir}/{p.rekap.terlambat}/{p.rekap.sakit}/{p.rekap.izin}/{p.rekap.alfa}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void openDetail(p.id)}
                        className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-pondok-800 hover:bg-emerald-100"
                      >
                        Kelola
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal Mulai Pertemuan */}
      <Modal
        open={startTarget !== null}
        title="Mulai Pertemuan Baru"
        subtitle={
          startTarget
            ? `${startTarget.mata_pelajaran} · Kelas ${startTarget.kelas} (Pertemuan ke-${startTarget.terlaksana_count + 1} dari ${startTarget.target_pertemuan})`
            : undefined
        }
        size="md"
        onClose={() => setStartTarget(null)}
      >
        <form onSubmit={(e) => void handleStartSubmit(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Tanggal Pertemuan</label>
            <input
              required
              type="date"
              max={new Date().toISOString().slice(0, 10)}
              value={startForm.tanggal}
              onChange={(e) => setStartForm((prev) => ({ ...prev, tanggal: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-pondok-600"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Materi Pokok *</label>
            <input
              required
              type="text"
              value={startForm.materi}
              onChange={(e) => setStartForm((prev) => ({ ...prev, materi: e.target.value }))}
              placeholder="Contoh: Bab 3 Hukum Nun Sukun dan Tanwin"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-pondok-600"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Rincian Materi / Catatan (Opsional)</label>
            <textarea
              rows={2}
              value={startForm.catatan}
              onChange={(e) => setStartForm((prev) => ({ ...prev, catatan: e.target.value }))}
              placeholder="Rincian sub-bab atau tugas santri..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-pondok-600"
            />
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
            <p className="mb-2.5 text-xs font-bold text-pondok-950">Aturan Waktu Scan QR & Auto-Alfa</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">Tepat Waktu (menit)</label>
                <input
                  required
                  type="number"
                  min={1}
                  max={30}
                  value={startForm.batas_tepat_waktu_menit}
                  onChange={(e) => {
                    const val = Math.max(1, Number(e.target.value) || 1)
                    setStartForm((prev) => ({
                      ...prev,
                      batas_tepat_waktu_menit: val,
                      batas_alfa_menit: Math.max(prev.batas_alfa_menit, val),
                    }))
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-pondok-600"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">Auto-Alfa (menit)</label>
                <input
                  required
                  type="number"
                  min={startForm.batas_tepat_waktu_menit}
                  max={60}
                  value={startForm.batas_alfa_menit}
                  onChange={(e) =>
                    setStartForm((prev) => ({
                      ...prev,
                      batas_alfa_menit: Math.max(prev.batas_tepat_waktu_menit, Number(e.target.value) || prev.batas_tepat_waktu_menit),
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-pondok-600"
                />
              </div>
            </div>
            <p className="mt-2 text-[11px] text-pondok-900/80">
              Scan ≤ {startForm.batas_tepat_waktu_menit} mnt = <strong>Hadir</strong>, {startForm.batas_tepat_waktu_menit}–{startForm.batas_alfa_menit} mnt = <strong>Terlambat</strong> (jam & durasi tercatat), lewat {startForm.batas_alfa_menit} mnt = <strong>Otomatis Alfa</strong> (santri dengan izin disetujui tetap tercatat Izin/Sakit).
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setStartTarget(null)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={starting}
              className="inline-flex items-center gap-2 rounded-xl bg-pondok-800 px-4 py-2 text-sm font-semibold text-white hover:bg-pondok-900 disabled:opacity-60"
            >
              {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              <span>Mulai & Buka Scan QR</span>
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={bulkAlfaOpen}
        title="Tandai Santri Belum Dipresensi → Alfa"
        message={`Sebanyak ${detail?.stats.belum ?? 0} santri yang belum memiliki catatan pada pertemuan ini akan ditandai sebagai ALFA.`}
        confirmLabel="Ya, Tandai Alfa"
        loading={bulkAlfaLoading}
        onConfirm={() => void handleTandaiAlfa()}
        onCancel={() => setBulkAlfaOpen(false)}
      />
    </DashboardLayout>
  )
}
