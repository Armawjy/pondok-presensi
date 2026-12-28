import { useEffect, useState, type FormEvent } from 'react'
import { ExternalLink, Loader2, LocateFixed, MapPin, Save } from 'lucide-react'
import { useToast } from '../../hooks/useToast'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import { fetchPengaturanSistem, updatePengaturanSistem } from '../../services/adminService'
import { extractApiErrorMessage } from '../../services/api'
import { HARI_OPTIONS } from '../../types/domain'

function parseLatLngOrMapsUrl(raw: string): { lat: number; lng: number } | null {
  const input = raw.trim()
  if (!input) return null

  // Google Maps !3dLAT!4dLNG format (exact place pin)
  const pinMatch = input.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/)
  if (pinMatch) {
    const lat = Number(pinMatch[1])
    const lng = Number(pinMatch[2])
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) return { lat, lng }
  }

  // Google Maps @LAT,LNG format
  const atMatch = input.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/)
  if (atMatch) {
    const lat = Number(atMatch[1])
    const lng = Number(atMatch[2])
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) return { lat, lng }
  }

  // Plain "lat, lng" format
  const plainMatch = input.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/)
  if (plainMatch) {
    const lat = Number(plainMatch[1])
    const lng = Number(plainMatch[2])
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) return { lat, lng }
  }

  return null
}

export function PengaturanSistemPage() {
  const toast = useToast()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [locating, setLocating] = useState(false)
  const [mapsInput, setMapsInput] = useState('')
  const [form, setForm] = useState({
    nama_pondok: '',
    alamat_pondok: '',
    latitude: '',
    longitude: '',
    radius_meter: '150',
    jam_masuk: '07:00',
    jam_pulang: '14:30',
    batas_keterlambatan_menit: '15',
    hari_aktif: ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'] as string[],
  })

  useEffect(() => {
    fetchPengaturanSistem()
      .then((data) => {
        if (data) {
          setForm({
            nama_pondok: data.nama_pondok,
            alamat_pondok: data.alamat_pondok,
            latitude: String(data.latitude),
            longitude: String(data.longitude),
            radius_meter: String(data.radius_meter),
            jam_masuk: data.jam_masuk,
            jam_pulang: data.jam_pulang,
            batas_keterlambatan_menit: String(data.batas_keterlambatan_menit),
            hari_aktif: data.hari_aktif,
          })
        }
      })
      .catch((err) => toast.error('Gagal memuat pengaturan', extractApiErrorMessage(err)))
      .finally(() => setLoading(false))
  }, [toast])

  const handleApplyMapsInput = () => {
    const parsed = parseLatLngOrMapsUrl(mapsInput)
    if (!parsed) {
      toast.error(
        'Format tidak dikenali',
        'Tempel koordinat seperti "-5.0986375, 119.5223281" atau tautan URL Google Maps.',
      )
      return
    }
    setForm((prev) => ({
      ...prev,
      latitude: String(parsed.lat),
      longitude: String(parsed.lng),
    }))
    setMapsInput('')
    toast.success('Koordinat diterapkan', `Lat: ${parsed.lat}, Lng: ${parsed.lng}`)
  }

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      toast.error('Tidak didukung', 'Browser Anda tidak mendukung Geolocation API.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(7))
        const lng = Number(pos.coords.longitude.toFixed(7))
        setForm((prev) => ({ ...prev, latitude: String(lat), longitude: String(lng) }))
        setLocating(false)
        toast.success('Lokasi berhasil diambil', `Lat: ${lat}, Lng: ${lng}`)
      },
      (err) => {
        setLocating(false)
        toast.error('Gagal mengambil GPS', err.message)
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    )
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await updatePengaturanSistem({
        ...form,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        radius_meter: Number(form.radius_meter),
        batas_keterlambatan_menit: Number(form.batas_keterlambatan_menit),
      })
      toast.success('Berhasil', 'Pengaturan sistem pondok pesantren berhasil disimpan.')
    } catch (err) {
      toast.error('Gagal menyimpan', extractApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const hasCoords = Boolean(form.latitude && form.longitude)
  const mapsPreviewUrl = hasCoords
    ? `https://www.google.com/maps?q=${encodeURIComponent(`${form.latitude},${form.longitude}`)}`
    : null

  return (
    <DashboardLayout
      title="Pengaturan Sistem"
      subtitle="Konfigurasi identitas pondok, koordinat GPS & radius absensi, jam masuk/pulang, dan hari aktif"
    >
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Memuat pengaturan sistem...
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="max-w-3xl space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Identitas Pondok Pesantren</h2>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Pondok</label>
              <input required value={form.nama_pondok} onChange={(e) => setForm({ ...form, nama_pondok: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-pondok-600" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Alamat Pondok</label>
              <textarea required rows={2} value={form.alamat_pondok} onChange={(e) => setForm({ ...form, alamat_pondok: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-pondok-600" />
            </div>
          </div>

          <div className="space-y-4 border-t border-slate-100 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-pondok-700" />
                <h2 className="text-sm font-bold text-slate-900">Lokasi GPS &amp; Radius Validasi</h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleLocateMe}
                  disabled={locating}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-pondok-800 hover:bg-emerald-100 disabled:opacity-60"
                >
                  {locating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LocateFixed className="h-3.5 w-3.5" />}
                  <span>Ambil Lokasi Saya</span>
                </button>
                {mapsPreviewUrl && (
                  <a
                    href={mapsPreviewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Cek Titik di Google Maps</span>
                  </a>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5">
              <label className="mb-1.5 block text-xs font-semibold text-pondok-900">
                Tempel Koordinat atau Link Google Maps (Isi Otomatis)
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={mapsInput}
                  onChange={(e) => setMapsInput(e.target.value)}
                  placeholder="Contoh: -5.0986375, 119.5223281 atau URL Google Maps"
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-pondok-600"
                />
                <button
                  type="button"
                  onClick={handleApplyMapsInput}
                  className="shrink-0 rounded-xl bg-pondok-800 px-4 py-2 text-xs font-semibold text-white hover:bg-pondok-900"
                >
                  Terapkan
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-600">
                Tips: Di Google Maps, klik kanan tepat di gerbang/halaman pondok lalu klik baris koordinat paling atas untuk menyalin.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Latitude</label>
                <input required type="number" step="any" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Longitude</label>
                <input required type="number" step="any" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Radius GPS (meter)</label>
                <input required type="number" min={10} max={5000} value={form.radius_meter} onChange={(e) => setForm({ ...form, radius_meter: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
          </div>

          <div className="space-y-4 border-t border-slate-100 pt-5">
            <h2 className="text-sm font-bold text-slate-900">Jam Operasional &amp; Hari Aktif</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Jam Masuk</label>
                <input required type="time" value={form.jam_masuk} onChange={(e) => setForm({ ...form, jam_masuk: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Jam Pulang</label>
                <input required type="time" value={form.jam_pulang} onChange={(e) => setForm({ ...form, jam_pulang: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Batas Keterlambatan (menit)</label>
                <input required type="number" min={0} max={180} value={form.batas_keterlambatan_menit} onChange={(e) => setForm({ ...form, batas_keterlambatan_menit: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {HARI_OPTIONS.map((h) => (
                <label key={h.value} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.hari_aktif.includes(h.value)}
                    onChange={() =>
                      setForm((prev) => ({
                        ...prev,
                        hari_aktif: prev.hari_aktif.includes(h.value)
                          ? prev.hari_aktif.filter((x) => x !== h.value)
                          : [...prev.hari_aktif, h.value],
                      }))
                    }
                    className="h-3.5 w-3.5 rounded border-slate-300 text-pondok-700"
                  />
                  <span>{h.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-5">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-pondok-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-pondok-900 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>Simpan Pengaturan</span>
            </button>
          </div>
        </form>
      )}
    </DashboardLayout>
  )
}
