import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Camera,
  CheckCircle2,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  RefreshCw,
} from 'lucide-react'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useToast } from '../../hooks/useToast'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import { extractApiErrorMessage } from '../../services/api'
import {
  fetchGuruAbsensiToday,
  submitGuruCheckIn,
  submitGuruCheckOut,
  type GuruAbsensiTodayResponse,
} from '../../services/guruService'

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

export function GuruAbsensiPage() {
  const toast = useToast()
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const [data, setData] = useState<GuruAbsensiTodayResponse | null>(null)
  const [loading, setLoading] = useState(true)

  const [coords, setCoords] = useState<{ lat: number; lng: number; accuracy: number } | null>(null)
  const [gpsLoading, setGpsLoading] = useState(false)
  const [gpsError, setGpsError] = useState<string | null>(null)

  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [selfieBlob, setSelfieBlob] = useState<Blob | null>(null)
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null)

  const [submitting, setSubmitting] = useState<'in' | 'out' | null>(null)

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setCameraActive(false)
  }, [])

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchGuruAbsensiToday()
      setData(res)
    } catch (err) {
      toast.error('Gagal memuat data absensi', extractApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    void loadData()
    return () => {
      stopCamera()
    }
  }, [loadData, stopCamera])

  const requestGps = () => {
    if (!navigator.geolocation) {
      setGpsError('Browser tidak mendukung Geolocation API.')
      return
    }
    setGpsLoading(true)
    setGpsError(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        })
        setGpsLoading(false)
      },
      (err) => {
        setGpsError(`Gagal mengambil lokasi GPS: ${err.message}`)
        setGpsLoading(false)
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    )
  }

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Browser tidak mendukung akses kamera MediaDevices.')
      return
    }
    setCameraError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      })
      streamRef.current = stream
      setCameraActive(true)
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream
        }
      }, 50)
    } catch (err) {
      setCameraError(`Tidak dapat mengakses kamera: ${err instanceof Error ? err.message : 'Izin ditolak'}`)
    }
  }

  const captureSelfie = () => {
    const video = videoRef.current
    if (!video) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth || 640
    canvas.height = video.videoHeight || 480
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob(
      (blob) => {
        if (!blob) return
        setSelfieBlob(blob)
        setSelfiePreview(URL.createObjectURL(blob))
        stopCamera()
      },
      'image/jpeg',
      0.85,
    )
  }

  const handleSubmit = async (mode: 'in' | 'out') => {
    if (!coords) {
      toast.error('Lokasi GPS belum diambil', 'Tekan tombol Ambil Lokasi GPS terlebih dahulu.')
      return
    }
    if (!selfieBlob) {
      toast.error('Foto selfie belum diambil', 'Buka kamera dan ambil foto selfie terlebih dahulu.')
      return
    }

    const formData = new FormData()
    formData.append('latitude', String(coords.lat))
    formData.append('longitude', String(coords.lng))
    formData.append('foto', selfieBlob, `selfie-${mode}-${Date.now()}.jpg`)

    setSubmitting(mode)
    try {
      const res = mode === 'in'
        ? await submitGuruCheckIn(formData)
        : await submitGuruCheckOut(formData)
      toast.success(mode === 'in' ? 'Absen Masuk Berhasil' : 'Absen Pulang Berhasil', res.message)
      setSelfieBlob(null)
      setSelfiePreview(null)
      void loadData()
    } catch (err) {
      toast.error('Absensi Ditolak', extractApiErrorMessage(err))
    } finally {
      setSubmitting(null)
    }
  }

  const estimatedDistance =
    coords && data?.pengaturan
      ? haversineMeters(coords.lat, coords.lng, data.pengaturan.latitude, data.pengaturan.longitude)
      : null
  const insideRadius =
    estimatedDistance !== null && data?.pengaturan
      ? estimatedDistance <= data.pengaturan.radius_meter
      : null

  const alreadyIn = Boolean(data?.today?.waktu_masuk)
  const alreadyOut = Boolean(data?.today?.waktu_pulang)

  return (
    <DashboardLayout
      title="Absensi Guru (GPS & Selfie)"
      subtitle="Validasi lokasi GPS terhadap radius pondok dan foto selfie real-time"
    >
      {loading && !data ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Memuat data absensi...
        </div>
      ) : data ? (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Step 1: GPS */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <MapPin className="h-4 w-4 text-pondok-700" />
                  <span>1. Lokasi GPS Anda</span>
                </h2>
                <button
                  type="button"
                  onClick={requestGps}
                  disabled={gpsLoading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-pondok-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-pondok-900 disabled:opacity-60"
                >
                  {gpsLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MapPin className="h-3.5 w-3.5" />}
                  <span>{coords ? 'Perbarui GPS' : 'Ambil Lokasi GPS'}</span>
                </button>
              </div>

              {data.pengaturan && (
                <p className="mt-2 text-xs text-slate-500">
                  Titik pondok: <span className="font-mono">{data.pengaturan.latitude}, {data.pengaturan.longitude}</span> · Radius maks: <strong>{data.pengaturan.radius_meter} m</strong>
                </p>
              )}

              {gpsError && (
                <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                  {gpsError}
                </div>
              )}

              {coords && (
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                  <p className="font-mono text-slate-700">
                    Lat: {coords.lat.toFixed(6)} · Lng: {coords.lng.toFixed(6)} (±{coords.accuracy} m)
                  </p>
                  {estimatedDistance !== null && (
                    <p className={`mt-1.5 font-semibold ${insideRadius ? 'text-emerald-700' : 'text-rose-700'}`}>
                      Estimasi jarak ke pondok: {estimatedDistance} m ({insideRadius ? 'Di dalam radius' : 'Di luar radius'})
                    </p>
                  )}
                </div>
              )}

              {/* Today Status */}
              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold text-slate-500 uppercase">Status Hari Ini ({data.tanggal})</p>
                <div className="mt-2 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-emerald-50 p-3">
                    <p className="text-slate-500">Absen Masuk</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-pondok-900">
                      {data.today?.waktu_masuk ?? 'Belum'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-teal-50 p-3">
                    <p className="text-slate-500">Absen Pulang</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-teal-900">
                      {data.today?.waktu_pulang ?? 'Belum'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Step 2: Camera Selfie */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Camera className="h-4 w-4 text-pondok-700" />
                  <span>2. Foto Selfie</span>
                </h2>
                {!cameraActive && !selfiePreview && (
                  <button
                    type="button"
                    onClick={() => void startCamera()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-pondok-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-pondok-900"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>Buka Kamera</span>
                  </button>
                )}
              </div>

              {cameraError && (
                <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                  {cameraError}
                </div>
              )}

              <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-slate-900/5">
                {cameraActive ? (
                  <div className="relative">
                    <video ref={videoRef} autoPlay playsInline muted className="aspect-[4/3] w-full object-cover" />
                    <div className="flex justify-center gap-2 bg-slate-900/80 p-3">
                      <button
                        type="button"
                        onClick={captureSelfie}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-600"
                      >
                        <Camera className="h-4 w-4" />
                        <span>Ambil Selfie</span>
                      </button>
                      <button
                        type="button"
                        onClick={stopCamera}
                        className="rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                ) : selfiePreview ? (
                  <div>
                    <img src={selfiePreview} alt="Preview Selfie" className="aspect-[4/3] w-full object-cover" />
                    <div className="flex items-center justify-between bg-emerald-50 px-4 py-2.5 text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                        <CheckCircle2 className="h-4 w-4" /> Selfie siap dikirim
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelfieBlob(null)
                          setSelfiePreview(null)
                          void startCamera()
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-pondok-800 hover:underline"
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> Foto Ulang
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex aspect-[4/3] flex-col items-center justify-center p-6 text-center text-xs text-slate-400">
                    <Camera className="h-10 w-10 text-slate-300" />
                    <p className="mt-2">Tekan &ldquo;Buka Kamera&rdquo; untuk mengambil foto selfie.</p>
                  </div>
                )}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={alreadyIn || submitting !== null}
                  onClick={() => void handleSubmit('in')}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-pondok-800 px-4 py-3 text-sm font-semibold text-white hover:bg-pondok-900 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting === 'in' ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
                  <span>{alreadyIn ? 'Sudah Masuk' : 'Absen Masuk'}</span>
                </button>
                <button
                  type="button"
                  disabled={!alreadyIn || alreadyOut || submitting !== null}
                  onClick={() => void handleSubmit('out')}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting === 'out' ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
                  <span>{alreadyOut ? 'Sudah Pulang' : 'Absen Pulang'}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-5 py-4">
              <h3 className="text-sm font-bold text-slate-900">Riwayat Absensi Pribadi (10 Terakhir)</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-2.5">Tanggal</th>
                    <th className="px-4 py-2.5">Masuk</th>
                    <th className="px-4 py-2.5">Pulang</th>
                    <th className="px-4 py-2.5">Jarak</th>
                    <th className="px-5 py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.history.map((r) => (
                    <tr key={r.id}>
                      <td className="px-5 py-3 font-medium text-slate-900">{r.tanggal}</td>
                      <td className="px-4 py-3 font-mono text-xs">{r.waktu_masuk || '-'}</td>
                      <td className="px-4 py-3 font-mono text-xs">{r.waktu_pulang || '-'}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {r.jarak_masuk_meter !== null ? `${r.jarak_masuk_meter} m` : '-'}
                      </td>
                      <td className="px-5 py-3 text-right"><StatusBadge status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}
    </DashboardLayout>
  )
}
