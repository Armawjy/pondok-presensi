import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Html5Qrcode } from 'html5-qrcode'
import { AlertTriangle, Camera, CheckCircle2, MoonStar, Square, Sun, UserX, XCircle } from 'lucide-react'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { EmptyState } from '../../components/ui/EmptyState'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useToast } from '../../hooks/useToast'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import { extractApiErrorMessage } from '../../services/api'
import {
  fetchGuruPresensiIbadah,
  manualIbadahInput,
  markRemainingIbadahAbsent,
  scanIbadahQr,
  type PresensiIbadahPageData,
} from '../../services/ibadahService'

export function GuruPresensiIbadahPage() {
  const toast = useToast()
  const [searchParams] = useSearchParams()
  const scannerRef = useRef<Html5Qrcode | null>(null)
  const lockRef = useRef(false)

  const [data, setData] = useState<PresensiIbadahPageData | null>(null)
  const [selectedJadwalId, setSelectedJadwalId] = useState<number | undefined>(undefined)
  const [selectedKelasId, setSelectedKelasId] = useState<number | undefined>(undefined)
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10))
  const [loading, setLoading] = useState(true)

  const [scanning, setScanning] = useState(false)
  const [tokenInput, setTokenInput] = useState('')
  const [lastError, setLastError] = useState<string | null>(null)
  const [confirmBulkOpen, setConfirmBulkOpen] = useState(false)
  const [bulkSaving, setBulkSaving] = useState(false)

  const stopScanner = useCallback(async () => {
    const inst = scannerRef.current
    scannerRef.current = null
    if (inst) {
      try {
        if (inst.isScanning) await inst.stop()
        inst.clear()
      } catch {
        // ignore cleanup
      }
    }
    setScanning(false)
  }, [])

  const loadData = useCallback(
    async (opts?: { jadwal?: number; kelas?: number; tgl?: string }) => {
      setLoading(true)
      try {
        const res = await fetchGuruPresensiIbadah({
          jadwal_ibadah_id: opts?.jadwal ?? selectedJadwalId,
          kelas_id: opts?.kelas ?? selectedKelasId,
          tanggal: opts?.tgl ?? tanggal,
        })
        setData(res)

        if (!opts?.jadwal && !selectedJadwalId) {
          const hint = searchParams.get('kegiatan')?.toLowerCase()
          const matched = hint
            ? res.jadwals.find((j) => j.nama_kegiatan.toLowerCase().includes(hint))
            : null
          const targetId = matched?.id ?? res.selected_jadwal_id ?? undefined
          setSelectedJadwalId(targetId)
          if (matched && matched.id !== res.selected_jadwal_id) {
            const refreshed = await fetchGuruPresensiIbadah({
              jadwal_ibadah_id: matched.id,
              tanggal: opts?.tgl ?? tanggal,
            })
            setData(refreshed)
            setSelectedKelasId(refreshed.selected_kelas_id ?? undefined)
            return
          }
        }

        if (!opts?.kelas && !selectedKelasId && res.selected_kelas_id) {
          setSelectedKelasId(res.selected_kelas_id)
        }
      } catch (err) {
        toast.error('Gagal memuat presensi ibadah', extractApiErrorMessage(err))
      } finally {
        setLoading(false)
      }
    },
    [selectedJadwalId, selectedKelasId, tanggal, searchParams, toast],
  )

  useEffect(() => {
    void loadData()
    return () => {
      void stopScanner()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleScanToken = useCallback(
    async (token: string) => {
      if (lockRef.current || !token.trim() || !selectedJadwalId) return
      lockRef.current = true
      setLastError(null)
      try {
        const res = await scanIbadahQr({
          token: token.trim(),
          jadwal_ibadah_id: selectedJadwalId,
          tanggal,
        })
        if (res.data.is_terlambat) {
          toast.info('Presensi Tercatat (Terlambat)', res.message)
        } else {
          toast.success('Presensi Tercatat', res.message)
        }
        setTokenInput('')
        void loadData({ jadwal: selectedJadwalId, kelas: selectedKelasId, tgl: tanggal })
      } catch (err) {
        const msg = extractApiErrorMessage(err)
        setLastError(msg)
        toast.error('Gagal', msg)
      } finally {
        window.setTimeout(() => {
          lockRef.current = false
        }, 1200)
      }
    },
    [selectedJadwalId, selectedKelasId, tanggal, toast, loadData],
  )

  const handleScanRef = useRef(handleScanToken)
  handleScanRef.current = handleScanToken

  const startScanner = async () => {
    setLastError(null)
    try {
      const inst = new Html5Qrcode('ibadah-qr-reader')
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
      setLastError(`Gagal membuka kamera: ${err instanceof Error ? err.message : 'Izin ditolak'}`)
    }
  }

  const handleManual = async (santriId: number, status: 'hadir' | 'tidak_hadir') => {
    if (!selectedJadwalId) return
    try {
      const res = await manualIbadahInput({
        santri_id: santriId,
        jadwal_ibadah_id: selectedJadwalId,
        tanggal,
        status,
      })
      toast.success('Tersimpan', res.message)
      void loadData({ jadwal: selectedJadwalId, kelas: selectedKelasId, tgl: tanggal })
    } catch (err) {
      toast.error('Gagal', extractApiErrorMessage(err))
    }
  }

  const handleMarkRemaining = async () => {
    if (!selectedJadwalId || !selectedKelasId) return
    setBulkSaving(true)
    try {
      const res = await markRemainingIbadahAbsent({
        jadwal_ibadah_id: selectedJadwalId,
        kelas_id: selectedKelasId,
        tanggal,
      })
      toast.success('Berhasil', res.message)
      setConfirmBulkOpen(false)
      void loadData({ jadwal: selectedJadwalId, kelas: selectedKelasId, tgl: tanggal })
    } catch (err) {
      toast.error('Gagal', extractApiErrorMessage(err))
    } finally {
      setBulkSaving(false)
    }
  }

  const activeJadwal = data?.jadwals.find((j) => j.id === selectedJadwalId)

  return (
    <DashboardLayout
      title="Presensi Sholat Dhuha & Dzuhur"
      subtitle="Terpisah dari absensi sekolah — scan QR santri atau tandai kehadiran secara manual"
    >
      <div className="mb-5 grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:grid-cols-3 sm:gap-3 sm:p-4">
        <div className="col-span-2 min-w-0 sm:col-span-1">
          <label className="mb-1 block text-xs font-semibold text-slate-600">Kegiatan Ibadah</label>
          <select
            value={selectedJadwalId ?? ''}
            onChange={(e) => {
              const id = Number(e.target.value)
              setLastError(null)
              setSelectedJadwalId(id)
              void loadData({ jadwal: id, kelas: selectedKelasId, tgl: tanggal })
            }}
            className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs sm:px-3 sm:text-sm"
          >
            {data?.jadwals.map((j) => (
              <option key={j.id} value={j.id}>
                {j.nama_kegiatan} ({j.jam_mulai}–{j.jam_selesai})
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0">
          <label className="mb-1 block text-xs font-semibold text-slate-600">Kelas</label>
          <select
            value={selectedKelasId ?? ''}
            onChange={(e) => {
              const id = Number(e.target.value)
              setLastError(null)
              setSelectedKelasId(id)
              void loadData({ jadwal: selectedJadwalId, kelas: id, tgl: tanggal })
            }}
            className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs sm:px-3 sm:text-sm"
          >
            {data?.kelas_list.map((k) => (
              <option key={k.id} value={k.id}>{k.nama}</option>
            ))}
          </select>
        </div>

        <div className="min-w-0">
          <label className="mb-1 block text-xs font-semibold text-slate-600">Tanggal</label>
          <input
            type="date"
            value={tanggal}
            max={new Date().toISOString().slice(0, 10)}
            onChange={(e) => {
              setLastError(null)
              setTanggal(e.target.value)
              void loadData({ jadwal: selectedJadwalId, kelas: selectedKelasId, tgl: e.target.value })
            }}
            className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs sm:px-3 sm:text-sm"
          />
        </div>
      </div>

      {data && data.jadwals.length === 0 && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Belum ada jadwal ibadah yang aktif. Minta Administrator untuk mengaktifkan jadwal Sholat
            Dhuha / Dzuhur di menu <strong>Jadwal Ibadah</strong>.
          </span>
        </div>
      )}

      {data && (
        <div className="mb-6 rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-pondok-800">
                {activeJadwal?.nama_kegiatan === 'Sholat Dhuha' ? <Sun className="h-5 w-5" /> : <MoonStar className="h-5 w-5" />}
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">{activeJadwal?.nama_kegiatan ?? 'Kegiatan Ibadah'}</p>
                <p className="text-xs text-slate-500">
                  Hadir: <strong>{data.stats.sudah_hadir}</strong> · Tidak Hadir: <strong>{data.stats.tidak_hadir}</strong> · Belum: <strong>{data.stats.belum_dipresensi}</strong> dari {data.stats.total_santri} santri
                </p>
              </div>
            </div>
            <span className="text-2xl font-bold text-pondok-800">{data.stats.persentase_hadir}%</span>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-pondok-600 transition-all"
              style={{ width: `${Math.min(100, data.stats.persentase_hadir)}%` }}
            />
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Scan QR Ibadah</h3>
            {!scanning ? (
              <button
                type="button"
                onClick={() => void startScanner()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-pondok-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-pondok-900"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Mulai Kamera</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void stopScanner()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white"
              >
                <Square className="h-3.5 w-3.5" />
                <span>Hentikan</span>
              </button>
            )}
          </div>

          <div id="ibadah-qr-reader" className="mt-3 min-h-[220px] overflow-hidden rounded-xl border border-slate-200 bg-slate-900/5" />

          {lastError && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{lastError}</div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault()
              void handleScanToken(tokenInput)
            }}
            className="mt-3 flex gap-2"
          >
            <input
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Atau input token QR..."
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button type="submit" className="rounded-xl bg-pondok-800 px-3.5 py-2 text-xs font-semibold text-white">
              Catat
            </button>
          </form>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
            <h3 className="text-sm font-bold text-slate-900">Daftar Kehadiran Kelas</h3>
            {data && selectedJadwalId && selectedKelasId && data.stats.belum_dipresensi > 0 && (
              <button
                type="button"
                onClick={() => setConfirmBulkOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <UserX className="h-3.5 w-3.5" />
                <span>Tandai Belum → Tidak Hadir ({data.stats.belum_dipresensi})</span>
              </button>
            )}
          </div>
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Memuat daftar santri...</div>
          ) : !data || data.roster.length === 0 ? (
            <EmptyState title="Belum ada santri untuk kelas & kegiatan ini" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-2.5">Santri</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-5 py-2.5 text-right">Input Manual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.roster.map((row) => (
                    <tr key={row.santri_id}>
                      <td className="px-5 py-3">
                        <p className="font-semibold text-slate-900">{row.nama_lengkap}</p>
                        <p className="font-mono text-xs text-slate-500">{row.nis}</p>
                      </td>
                      <td className="px-4 py-3">
                        {row.presensi ? (
                          <div className="flex flex-col items-start gap-1">
                            <StatusBadge status={row.presensi.status} />
                            <span className="text-[10px] text-slate-400">
                              {row.presensi.waktu_presensi || '-'} ({row.presensi.metode_presensi.toUpperCase()})
                            </span>
                            {row.presensi.keterangan && (
                              <span
                                className={
                                  row.presensi.keterangan.toLowerCase().includes('terlambat')
                                    ? 'rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800'
                                    : 'text-[10px] text-slate-500'
                                }
                              >
                                {row.presensi.keterangan}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Belum</span>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleManual(row.santri_id, 'hadir')}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-pondok-800 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Hadir
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleManual(row.santri_id, 'tidak_hadir')}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Tidak
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmBulkOpen}
        title="Tandai Santri Belum Presensi"
        message={`Tandai ${data?.stats.belum_dipresensi ?? 0} santri yang belum melakukan scan/presensi pada ${activeJadwal?.nama_kegiatan ?? 'kegiatan ini'} tanggal ${tanggal} sebagai TIDAK HADIR?`}
        confirmLabel="Ya, Tandai Tidak Hadir"
        loading={bulkSaving}
        onConfirm={() => void handleMarkRemaining()}
        onCancel={() => setConfirmBulkOpen(false)}
      />
    </DashboardLayout>
  )
}
