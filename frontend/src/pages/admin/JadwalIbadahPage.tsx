import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Edit2, History, Loader2, MoonStar, Power, Sun } from 'lucide-react'
import { EmptyState } from '../../components/ui/EmptyState'
import { Modal } from '../../components/ui/Modal'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useToast } from '../../hooks/useToast'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import {
  fetchAdminLookups,
  fetchJadwalIbadahHistories,
  listJadwalIbadah,
  toggleJadwalIbadah,
  updateJadwalIbadah,
} from '../../services/adminService'
import { extractApiErrorMessage } from '../../services/api'
import {
  HARI_OPTIONS,
  type AdminLookups,
  type JadwalIbadahHistoryItem,
  type JadwalIbadahItem,
} from '../../types/domain'

export function JadwalIbadahPage() {
  const toast = useToast()
  const [items, setItems] = useState<JadwalIbadahItem[]>([])
  const [lookups, setLookups] = useState<AdminLookups | null>(null)
  const [loading, setLoading] = useState(true)

  const [editing, setEditing] = useState<JadwalIbadahItem | null>(null)
  const [form, setForm] = useState({
    nama_kegiatan: 'Sholat Dhuha' as 'Sholat Dhuha' | 'Sholat Dzuhur',
    hari: [] as string[],
    jam_mulai: '07:15',
    jam_selesai: '07:45',
    status_aktif: true,
    keterangan: '',
    kelas_ids: [] as number[],
    catatan: '',
  })
  const [saving, setSaving] = useState(false)

  const [historyTarget, setHistoryTarget] = useState<JadwalIbadahItem | null>(null)
  const [histories, setHistories] = useState<JadwalIbadahHistoryItem[]>([])

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [list, l] = await Promise.all([listJadwalIbadah(), fetchAdminLookups()])
      setItems(list)
      setLookups(l)
    } catch (err) {
      toast.error('Gagal memuat jadwal ibadah', extractApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const openEdit = (ji: JadwalIbadahItem) => {
    setEditing(ji)
    setForm({
      nama_kegiatan: ji.nama_kegiatan,
      hari: ji.hari,
      jam_mulai: ji.jam_mulai,
      jam_selesai: ji.jam_selesai,
      status_aktif: ji.status_aktif,
      keterangan: ji.keterangan || '',
      kelas_ids: ji.kelas.map((k) => k.id),
      catatan: '',
    })
  }

  const openHistory = async (ji: JadwalIbadahItem) => {
    setHistoryTarget(ji)
    try {
      const h = await fetchJadwalIbadahHistories(ji.id)
      setHistories(h)
    } catch (err) {
      toast.error('Gagal memuat riwayat', extractApiErrorMessage(err))
    }
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!editing) return
    setSaving(true)
    try {
      await updateJadwalIbadah(editing.id, form)
      toast.success('Berhasil', 'Jadwal kegiatan ibadah diperbarui dan dicatat dalam riwayat.')
      setEditing(null)
      void loadData()
    } catch (err) {
      toast.error('Gagal menyimpan', extractApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handleToggle = async (ji: JadwalIbadahItem) => {
    try {
      await toggleJadwalIbadah(ji.id)
      toast.success('Berhasil', `Status ${ji.nama_kegiatan} berhasil diubah.`)
      void loadData()
    } catch (err) {
      toast.error('Gagal mengubah status', extractApiErrorMessage(err))
    }
  }

  return (
    <DashboardLayout
      title="Manajemen Jadwal Sholat & Ibadah"
      subtitle="Atur jam mulai/selesai Sholat Dhuha dan Dzuhur, hari pelaksanaan, kelas wajib, dan riwayat perubahan"
    >
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Memuat jadwal ibadah...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white"><EmptyState /></div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {items.map((ji) => {
            const Icon = ji.nama_kegiatan === 'Sholat Dhuha' ? Sun : MoonStar
            return (
              <div key={ji.id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-pondok-800">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{ji.nama_kegiatan}</h3>
                      <p className="font-mono text-sm font-semibold text-pondok-700">
                        {ji.jam_mulai} – {ji.jam_selesai}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={ji.status_aktif ? 'aktif' : 'nonaktif'} />
                </div>

                <p className="mt-3 text-xs text-slate-600">{ji.keterangan || '-'}</p>

                <div className="mt-4">
                  <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">Hari Pelaksanaan</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {ji.hari.map((h) => (
                      <span key={h} className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700">
                        {h}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-4">
                  <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">Kelas Wajib ({ji.kelas.length})</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {ji.kelas.map((k) => (
                      <span key={k.id} className="rounded-lg bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-pondok-800">
                        {k.nama}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => openEdit(ji)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-pondok-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-pondok-900"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    <span>Ubah Jadwal</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggle(ji)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                      ji.status_aktif
                        ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                        : 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                    <span>{ji.status_aktif ? 'Nonaktifkan' : 'Aktifkan Jadwal'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void openHistory(ji)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-pondok-800 hover:bg-emerald-100"
                  >
                    <History className="h-3.5 w-3.5" />
                    <span>Riwayat ({ji.histories_count})</span>
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal open={editing !== null} title={`Ubah Jadwal ${editing?.nama_kegiatan ?? ''}`} onClose={() => setEditing(null)}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Jam Mulai</label>
              <input required type="time" value={form.jam_mulai} onChange={(e) => setForm({ ...form, jam_mulai: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Jam Selesai</label>
              <input required type="time" value={form.jam_selesai} onChange={(e) => setForm({ ...form, jam_selesai: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Hari Pelaksanaan</label>
            <div className="flex flex-wrap gap-2">
              {HARI_OPTIONS.map((h) => (
                <label key={h.value} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={form.hari.includes(h.value)}
                    onChange={() =>
                      setForm((prev) => ({
                        ...prev,
                        hari: prev.hari.includes(h.value)
                          ? prev.hari.filter((x) => x !== h.value)
                          : [...prev.hari, h.value],
                      }))
                    }
                    className="h-3.5 w-3.5 rounded border-slate-300 text-pondok-700"
                  />
                  <span>{h.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Kelas Wajib</label>
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 p-3">
              {lookups?.kelas.map((k) => (
                <label key={k.id} className="inline-flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.kelas_ids.includes(k.id)}
                    onChange={() =>
                      setForm((prev) => ({
                        ...prev,
                        kelas_ids: prev.kelas_ids.includes(k.id)
                          ? prev.kelas_ids.filter((x) => x !== k.id)
                          : [...prev.kelas_ids, k.id],
                      }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-pondok-700"
                  />
                  <span>{k.nama}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Keterangan</label>
            <textarea rows={2} value={form.keterangan} onChange={(e) => setForm({ ...form, keterangan: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Catatan Perubahan (untuk Riwayat)</label>
            <input value={form.catatan} onChange={(e) => setForm({ ...form, catatan: e.target.value })} placeholder="contoh: Penyesuaian bulan Ramadhan" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div>
              <p className="text-xs font-semibold text-slate-800">Status Jadwal</p>
              <p className="text-[11px] text-slate-500">
                Jadwal yang aktif langsung muncul di halaman Presensi Ibadah guru.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={form.status_aktif}
                onChange={(e) => setForm({ ...form, status_aktif: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-pondok-700"
              />
              <span>{form.status_aktif ? 'Aktif' : 'Nonaktif'}</span>
            </label>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setEditing(null)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Batal</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-pondok-800 px-4 py-2 text-sm font-semibold text-white">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Simpan Perubahan</span>
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={historyTarget !== null} title={`Riwayat Jadwal — ${historyTarget?.nama_kegiatan ?? ''}`} onClose={() => setHistoryTarget(null)}>
        {histories.length === 0 ? (
          <EmptyState title="Belum ada riwayat perubahan" />
        ) : (
          <div className="space-y-3">
            {histories.map((h) => (
              <div key={h.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold uppercase text-pondok-800">{h.aksi}</span>
                  <span className="text-slate-500">{new Date(h.created_at).toLocaleString('id-ID')}</span>
                </div>
                <p className="mt-1 text-slate-700">{h.catatan || '-'}</p>
                <p className="mt-1 text-slate-500">Oleh: <span className="font-semibold text-slate-800">{h.changed_by}</span></p>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </DashboardLayout>
  )
}
