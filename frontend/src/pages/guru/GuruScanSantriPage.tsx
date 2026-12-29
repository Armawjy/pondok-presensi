import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import {
  Camera,
  CheckCircle2,
  ClipboardEdit,
  Loader2,
  QrCode,
  Square,
  UserX,
} from 'lucide-react'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { EmptyState } from '../../components/ui/EmptyState'
import { Modal } from '../../components/ui/Modal'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useToast } from '../../hooks/useToast'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import { extractApiErrorMessage } from '../../services/api'
import {
  fetchGuruKelasRoster,
  markRemainingSantriAlfa,
  submitSantriManualAbsensi,
  submitSantriScanQr,
  type KelasRosterResponse,
  type ScanQrResponse,
} from '../../services/guruService'

export function GuruScanSantriPage() {
  const toast = useToast()
  const scannerRef = useRef<Html5Qrcode | null>(null)
  const scanLockRef = useRef(false)

  const [tab, setTab] = useState<'scan' | 'manual'>('scan')
  const [mode, setMode] = useState<'datang' | 'pulang'>('datang')
  const [scanning, setScanning] = useState(false)
  const [manualToken, setManualToken] = useState('')
  const [lastResult, setLastResult] = useState<ScanQrResponse['data'] | null>(null)
  const [scanError, setScanError] = useState<string | null>(null)

  const [rosterData, setRosterData] = useState<KelasRosterResponse | null>(null)
  const [selectedKelasId, setSelectedKelasId] = useState<number | undefined>(undefined)
  const [manualTarget, setManualTarget] = useState<{ santri_id: number; nama_lengkap: string } | null>(null)
  const [manualForm, setManualForm] = useState<{
    status: 'sakit' | 'izin' | 'alfa' | 'izin_pulang'
    keterangan: string
  }>({ status: 'sakit', keterangan: '' })
  const [savingManual, setSavingManual] = useState(false)
  const [confirmAlfaOpen, setConfirmAlfaOpen] = useState(false)
  const [bulkAlfaSaving, setBulkAlfaSaving] = useState(false)

  const stopScanner = useCallback(async () => {
    const instance = scannerRef.current
    scannerRef.current = null
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop()
        }
        instance.clear()
      } catch {
        // Ignore cleanup errors when already stopped
      }
    }
    setScanning(false)
  }, [])

  const processToken = useCallback(
    async (token: string) => {
      if (scanLockRef.current || !token.trim()) return
      scanLockRef.current = true
      setScanError(null)
      try {
        const res = await submitSantriScanQr({ token: token.trim(), mode })
        setLastResult(res.data)
        toast.success('Scan Berhasil', res.message)
        setManualToken('')
      } catch (err) {
        const msg = extractApiErrorMessage(err, 'QR Code tidak valid.')
        setScanError(msg)
        toast.error('Scan Gagal', msg)
      } finally {
        window.setTimeout(() => {
          scanLockRef.current = false
        }, 1500)
      }
    },
    [mode, toast],
  )

  const startScanner = async () => {
    setScanError(null)
    try {
      const instance = new Html5Qrcode('qr-reader-container')
      scannerRef.current = instance
      setScanning(true)
      await instance.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          void processToken(decodedText)
        },
        () => {},
      )
    } catch (err) {
      setScanning(false)
      setScanError(`Gagal membuka kamera scanner: ${err instanceof Error ? err.message : 'Izin ditolak'}`)
    }
  }

  useEffect(() => {
    return () => {
      void stopScanner()
    }
  }, [stopScanner])

  const loadRoster = useCallback(
    async (kelasId?: number) => {
      try {
        const res = await fetchGuruKelasRoster({ kelas_id: kelasId })
        setRosterData(res)
        if (!kelasId && res.selected_kelas_id) {
          setSelectedKelasId(res.selected_kelas_id)
        }
      } catch (err) {
        toast.error('Gagal memuat daftar santri', extractApiErrorMessage(err))
      }
    },
    [toast],
  )

  useEffect(() => {
    if (tab === 'manual') {
      void stopScanner()
      void loadRoster(selectedKelasId)
    }
  }, [tab, selectedKelasId, loadRoster, stopScanner])

  const handleManualSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!manualTarget) return
    setSavingManual(true)
    try {
      const res = await submitSantriManualAbsensi({
        santri_id: manualTarget.santri_id,
        status: manualForm.status,
        keterangan: manualForm.keterangan || undefined,
      })
      toast.success('Berhasil', res.message)
      setManualTarget(null)
      setManualForm({ status: 'sakit', keterangan: '' })
      void loadRoster(selectedKelasId)
    } catch (err) {
      toast.error('Gagal menyimpan', extractApiErrorMessage(err))
    } finally {
      setSavingManual(false)
    }
  }

  const belumCount = rosterData?.roster.filter((r) => !r.absensi).length ?? 0

  const handleMarkRemainingAlfa = async () => {
    if (!selectedKelasId) return
    setBulkAlfaSaving(true)
    try {
      const res = await markRemainingSantriAlfa({ kelas_id: selectedKelasId })
      toast.success('Berhasil', res.message)
      setConfirmAlfaOpen(false)
      void loadRoster(selectedKelasId)
    } catch (err) {
      toast.error('Gagal', extractApiErrorMessage(err))
    } finally {
      setBulkAlfaSaving(false)
    }
  }

  return (
    <DashboardLayout
      title="Scan QR & Absensi Santri"
      subtitle="Pindai QR Code santri (mode datang/pulang) atau input absensi manual pada kelas binaan"
    >
      <div className="mb-5 grid w-full grid-cols-2 rounded-xl border border-slate-200 bg-white p-1 shadow-sm sm:inline-flex sm:w-auto">
        <button
          type="button"
          onClick={() => setTab('scan')}
          className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition sm:px-4 ${
            tab === 'scan' ? 'bg-pondok-800 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <QrCode className="h-4 w-4 shrink-0" />
          <span>Scan QR Santri</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('manual')}
          className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition sm:px-4 ${
            tab === 'manual' ? 'bg-pondok-800 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ClipboardEdit className="h-4 w-4 shrink-0" />
          <span>Input Absensi Manual</span>
        </button>
      </div>

      {tab === 'scan' ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:justify-between">
              <div className="grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-1 sm:inline-flex">
                {(['datang', 'pulang'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`rounded-lg px-2.5 py-1.5 text-center text-[11px] font-bold uppercase transition sm:px-4 sm:text-xs ${
                      mode === m ? 'bg-pondok-800 text-white' : 'text-slate-600'
                    }`}
                  >
                    Mode {m}
                  </button>
                ))}
              </div>

              {!scanning ? (
                <button
                  type="button"
                  onClick={() => void startScanner()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-pondok-800 px-3 py-2 text-xs font-semibold text-white hover:bg-pondok-900 sm:px-4"
                >
                  <Camera className="h-4 w-4 shrink-0" />
                  <span>Mulai Kamera</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void stopScanner()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 sm:px-4"
                >
                  <Square className="h-3.5 w-3.5 shrink-0" />
                  <span>Hentikan Kamera</span>
                </button>
              )}
            </div>

            <div
              id="qr-reader-container"
              className="mt-4 min-h-[260px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-900/5"
            />

            <form
              onSubmit={(e) => {
                e.preventDefault()
                void processToken(manualToken)
              }}
              className="mt-4 flex gap-2"
            >
              <input
                type="text"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder="Atau tempel token QR santri..."
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-pondok-600"
              />
              <button
                type="submit"
                className="rounded-xl bg-pondok-800 px-4 py-2 text-xs font-semibold text-white hover:bg-pondok-900"
              >
                Verifikasi
              </button>
            </form>
          </div>

          <div className="space-y-4">
            {scanError && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm font-medium text-rose-800">
                {scanError}
              </div>
            )}

            {lastResult ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 shadow-sm">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span>Scan Terakhir Berhasil ({lastResult.mode.toUpperCase()})</span>
                </div>
                <dl className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-slate-600">Nama Santri</dt>
                    <dd className="font-bold text-slate-900">{lastResult.santri.nama_lengkap}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-600">NIS</dt>
                    <dd className="font-mono text-slate-800">{lastResult.santri.nis}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-600">Kelas</dt>
                    <dd className="font-medium text-slate-800">{lastResult.santri.kelas}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-600">Waktu Server</dt>
                    <dd className="font-mono font-bold text-pondok-900">{lastResult.waktu}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-600">Status</dt>
                    <dd><StatusBadge status={lastResult.status} /></dd>
                  </div>
                </dl>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-8">
                <EmptyState
                  title="Siap Memindai QR Santri"
                  description="Arahkan kamera ke kartu QR Code santri atau gunakan kolom input token untuk pengujian."
                />
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:flex sm:items-center sm:justify-between sm:p-4">
            <div className={`${selectedKelasId && belumCount > 0 ? '' : 'col-span-2'} flex items-center gap-2 sm:w-auto`}>
              <label className="hidden text-sm font-semibold text-slate-700 sm:inline">Kelas Binaan:</label>
              <select
                value={selectedKelasId ?? ''}
                onChange={(e) => setSelectedKelasId(Number(e.target.value))}
                className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs sm:w-auto sm:px-3.5 sm:text-sm"
              >
                {rosterData?.kelas_list.map((k) => (
                  <option key={k.id} value={k.id}>{k.nama}</option>
                ))}
              </select>
            </div>

            {selectedKelasId && belumCount > 0 && (
              <button
                type="button"
                onClick={() => setConfirmAlfaOpen(true)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 sm:w-auto sm:px-3.5"
              >
                <UserX className="h-3.5 w-3.5 shrink-0" />
                <span className="sm:hidden">Alfa ({belumCount})</span>
                <span className="hidden sm:inline">Tandai Belum → Alfa ({belumCount})</span>
              </button>
            )}
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {!rosterData || rosterData.roster.length === 0 ? (
              <EmptyState title="Tidak ada santri pada kelas ini" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                    <tr>
                      <th className="px-5 py-3">Santri</th>
                      <th className="px-4 py-3">Datang / Pulang</th>
                      <th className="px-4 py-3">Status Hari Ini</th>
                      <th className="px-5 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rosterData.roster.map((row) => (
                      <tr key={row.santri_id}>
                        <td className="px-5 py-3">
                          <p className="font-semibold text-slate-900">{row.nama_lengkap}</p>
                          <p className="font-mono text-xs text-slate-500">{row.nis}</p>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600">
                          {row.absensi?.waktu_datang || '-'} / {row.absensi?.waktu_pulang || '-'}
                        </td>
                        <td className="px-4 py-3">
                          {row.absensi ? (
                            <div className="flex flex-col items-start gap-1">
                              <StatusBadge status={row.absensi.status} />
                              {row.absensi.menit_terlambat > 0 && (
                                <span className="text-[10px] font-semibold text-amber-700">
                                  Terlambat {row.absensi.menit_terlambat} mnt
                                </span>
                              )}
                              {row.absensi.keterangan && (
                                <span className="text-[10px] text-slate-500">
                                  {row.absensi.keterangan}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">Belum tercatat</span>
                          )}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setManualTarget({ santri_id: row.santri_id, nama_lengkap: row.nama_lengkap })
                              setManualForm({ status: 'sakit', keterangan: '' })
                            }}
                            className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-pondok-800 hover:bg-emerald-100"
                          >
                            Input Manual
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <Modal
        open={manualTarget !== null}
        title={`Input Absensi Manual — ${manualTarget?.nama_lengkap ?? ''}`}
        size="md"
        onClose={() => setManualTarget(null)}
      >
        <form onSubmit={handleManualSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
            <select
              value={manualForm.status}
              onChange={(e) =>
                setManualForm({
                  ...manualForm,
                  status: e.target.value as 'sakit' | 'izin' | 'alfa' | 'izin_pulang',
                })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="sakit">Sakit</option>
              <option value="izin">Izin</option>
              <option value="alfa">Alfa</option>
              <option value="izin_pulang">Izin Pulang</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Keterangan</label>
            <textarea
              rows={3}
              value={manualForm.keterangan}
              onChange={(e) => setManualForm({ ...manualForm, keterangan: e.target.value })}
              placeholder="Catatan tambahan (opsional)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setManualTarget(null)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">
              Batal
            </button>
            <button
              type="submit"
              disabled={savingManual}
              className="inline-flex items-center gap-2 rounded-xl bg-pondok-800 px-4 py-2 text-sm font-semibold text-white"
            >
              {savingManual && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Simpan</span>
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmAlfaOpen}
        title="Tandai Santri Belum Scan"
        message={`Tandai ${belumCount} santri yang belum memiliki catatan absensi hari ini sebagai ALFA?`}
        confirmLabel="Ya, Tandai Alfa"
        loading={bulkAlfaSaving}
        onConfirm={() => void handleMarkRemainingAlfa()}
        onCancel={() => setConfirmAlfaOpen(false)}
      />
    </DashboardLayout>
  )
}
