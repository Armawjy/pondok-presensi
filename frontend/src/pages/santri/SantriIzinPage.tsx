import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Loader2, Paperclip, Send } from 'lucide-react'
import { EmptyState } from '../../components/ui/EmptyState'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useToast } from '../../hooks/useToast'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import { extractApiErrorMessage, openOrDownloadProtectedFile } from '../../services/api'
import { listSantriIzin, submitSantriIzin, type IzinItem } from '../../services/izinService'

export function SantriIzinPage() {
  const toast = useToast()
  const [items, setItems] = useState<IzinItem[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [jenis, setJenis] = useState<'sakit' | 'izin_pulang'>('sakit')
  const [mulai, setMulai] = useState(() => new Date().toISOString().slice(0, 10))
  const [selesai, setSelesai] = useState(() => new Date().toISOString().slice(0, 10))
  const [alasan, setAlasan] = useState('')
  const [file, setFile] = useState<File | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      setItems(await listSantriIzin())
    } catch (err) {
      toast.error('Gagal memuat riwayat izin', extractApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const fd = new FormData()
      fd.append('jenis_izin', jenis)
      fd.append('tanggal_mulai', mulai)
      fd.append('tanggal_selesai', selesai)
      fd.append('alasan', alasan)
      if (file) fd.append('lampiran', file)
      const res = await submitSantriIzin(fd)
      toast.success('Pengajuan Terkirim', res.message)
      setAlasan('')
      setFile(null)
      void loadData()
    } catch (err) {
      toast.error('Gagal mengajukan izin', extractApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <DashboardLayout
      title="Pengajuan Izin Santri"
      subtitle="Ajukan izin sakit atau izin pulang beserta bukti pendukung"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
          <h2 className="text-sm font-bold text-slate-900">Form Pengajuan Izin</h2>
          <select value={jenis} onChange={(e) => setJenis(e.target.value as 'sakit' | 'izin_pulang')} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="sakit">Izin Sakit</option>
            <option value="izin_pulang">Izin Pulang</option>
          </select>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Tanggal Mulai</label>
              <input required type="date" value={mulai} onChange={(e) => setMulai(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Tanggal Selesai</label>
              <input required type="date" value={selesai} onChange={(e) => setSelesai(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <textarea required rows={3} value={alasan} onChange={(e) => setAlasan(e.target.value)} placeholder="Alasan izin..." className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
          <button type="submit" disabled={saving} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-pondok-800 px-4 py-2.5 text-sm font-semibold text-white">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>Kirim Pengajuan</span>
          </button>
        </form>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-7">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-bold text-slate-900">Status Pengajuan Izin Saya</h2>
          </div>
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Memuat riwayat...</div>
          ) : items.length === 0 ? (
            <EmptyState title="Belum ada pengajuan izin" />
          ) : (
            <div className="divide-y divide-slate-100">
              {items.map((item) => (
                <div key={item.id} className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold capitalize text-slate-900">
                      {item.jenis_izin.replace('_', ' ')} · {item.tanggal_mulai} s/d {item.tanggal_selesai}
                    </p>
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600">{item.alasan}</p>
                  {item.lampiran_url && (
                    <button
                      type="button"
                      onClick={() => {
                        void openOrDownloadProtectedFile(item.lampiran_url!).catch((err) =>
                          toast.error('Gagal membuka bukti', extractApiErrorMessage(err)),
                        )
                      }}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-pondok-700 hover:underline"
                    >
                      <Paperclip className="h-3.5 w-3.5" /> Lihat Bukti
                    </button>
                  )}
                  {item.catatan_keputusan && (
                    <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
                      <strong>Catatan:</strong> {item.catatan_keputusan}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}
