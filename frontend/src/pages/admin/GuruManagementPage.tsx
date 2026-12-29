import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Edit2, Loader2, Plus, Search, Trash2 } from 'lucide-react'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { EmptyState } from '../../components/ui/EmptyState'
import { Modal } from '../../components/ui/Modal'
import { Pagination } from '../../components/ui/Pagination'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useToast } from '../../hooks/useToast'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import {
  createGuru,
  deleteGuru,
  fetchAdminLookups,
  listGurus,
  updateGuru,
} from '../../services/adminService'
import { extractApiErrorMessage } from '../../services/api'
import type { AdminLookups, GuruItem, PaginationMeta } from '../../types/domain'

const EMPTY_FORM = {
  nip: '',
  nama: '',
  jenis_kelamin: 'putra' as 'putra' | 'putri',
  spesialisasi_mapel: '',
  no_hp: '',
  status_kepegawaian: 'tetap' as 'tetap' | 'honorer' | 'kontrak' | 'pengabdian',
  is_active: true,
  mata_pelajaran_ids: [] as number[],
}

export function GuruManagementPage() {
  const toast = useToast()
  const [items, setItems] = useState<GuruItem[]>([])
  const [meta, setMeta] = useState<PaginationMeta>({ current_page: 1, last_page: 1, per_page: 10, total: 0 })
  const [lookups, setLookups] = useState<AdminLookups | null>(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<GuruItem | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [fotoFile, setFotoFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)

  const [deleting, setDeleting] = useState<GuruItem | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await listGurus({ page, per_page: 10, search: search || undefined })
      setItems(res.data)
      setMeta(res.meta)
    } catch (err) {
      toast.error('Gagal memuat guru', extractApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [page, search, toast])

  useEffect(() => {
    void fetchAdminLookups().then(setLookups).catch(() => {})
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFotoFile(null)
    setModalOpen(true)
  }

  const openEdit = (guru: GuruItem) => {
    setEditing(guru)
    setForm({
      nip: guru.nip,
      nama: guru.nama,
      jenis_kelamin: guru.jenis_kelamin,
      spesialisasi_mapel: guru.spesialisasi_mapel || '',
      no_hp: guru.no_hp || '',
      status_kepegawaian: guru.status_kepegawaian,
      is_active: guru.is_active,
      mata_pelajaran_ids: guru.mata_pelajarans.map((m) => m.id),
    })
    setFotoFile(null)
    setModalOpen(true)
  }

  const toggleMapel = (id: number) => {
    setForm((prev) => ({
      ...prev,
      mata_pelajaran_ids: prev.mata_pelajaran_ids.includes(id)
        ? prev.mata_pelajaran_ids.filter((x) => x !== id)
        : [...prev.mata_pelajaran_ids, id],
    }))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      let body: FormData | Record<string, unknown> = form
      if (fotoFile) {
        const fd = new FormData()
        fd.append('nip', form.nip)
        fd.append('nama', form.nama)
        fd.append('jenis_kelamin', form.jenis_kelamin)
        if (form.spesialisasi_mapel) fd.append('spesialisasi_mapel', form.spesialisasi_mapel)
        if (form.no_hp) fd.append('no_hp', form.no_hp)
        fd.append('status_kepegawaian', form.status_kepegawaian)
        fd.append('is_active', form.is_active ? '1' : '0')
        form.mata_pelajaran_ids.forEach((id) => fd.append('mata_pelajaran_ids[]', String(id)))
        fd.append('foto', fotoFile)
        body = fd
      }
      if (editing) {
        await updateGuru(editing.id, body)
        toast.success('Berhasil', 'Data guru berhasil diperbarui.')
      } else {
        await createGuru(body)
        toast.success('Berhasil', 'Data guru berhasil ditambahkan.')
      }
      setModalOpen(false)
      setFotoFile(null)
      void loadData()
    } catch (err) {
      toast.error('Gagal menyimpan', extractApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    setDeleteLoading(true)
    try {
      await deleteGuru(deleting.id)
      toast.success('Berhasil', 'Data guru berhasil dihapus.')
      setDeleting(null)
      void loadData()
    } catch (err) {
      toast.error('Gagal menghapus', extractApiErrorMessage(err))
    } finally {
      setDeleteLoading(false)
    }
  }

  return (
    <DashboardLayout
      title="Master Data Guru"
      subtitle="Kelola data guru/ustadz, mata pelajaran yang diampu, dan status kepegawaian"
    >
      <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:flex sm:justify-between sm:p-4">
        <div className="relative min-w-0 sm:w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="Cari NIP / nama..."
            className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-xs outline-none focus:border-pondok-600 sm:text-sm"
          />
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-pondok-800 px-3 py-2 text-xs font-semibold text-white hover:bg-pondok-900 sm:gap-2 sm:px-4 sm:text-sm"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Tambah Guru</span>
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Memuat data guru...</div>
        ) : items.length === 0 ? (
          <EmptyState title="Data guru tidak ditemukan" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">NIP / Nama</th>
                  <th className="px-4 py-3">Gender</th>
                  <th className="px-4 py-3">Mata Pelajaran</th>
                  <th className="px-4 py-3">Kepegawaian</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((g) => (
                  <tr key={g.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        {g.foto_url ? (
                          <img
                            src={g.foto_url}
                            alt={g.nama}
                            className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-slate-200"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-50 text-xs font-bold text-teal-800">
                            {g.nama.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <p className="font-semibold text-slate-900">{g.nama}</p>
                          <p className="font-mono text-xs text-slate-500">{g.nip}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={g.jenis_kelamin} /></td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {g.mata_pelajarans.length > 0 ? g.mata_pelajarans.map((m) => (
                          <span key={m.id} className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-pondok-800">
                            {m.nama}
                          </span>
                        )) : <span className="text-xs text-slate-400">-</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs capitalize text-slate-700">{g.status_kepegawaian}</td>
                    <td className="px-4 py-3"><StatusBadge status={g.is_active ? 'aktif' : 'nonaktif'} /></td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button type="button" onClick={() => openEdit(g)} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100">
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => setDeleting(g)} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <Modal open={modalOpen} title={editing ? 'Edit Data Guru' : 'Tambah Guru Baru'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">NIP</label>
              <input required value={form.nip} onChange={(e) => setForm({ ...form, nip: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-pondok-600" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Jenis Kelamin</label>
              <select value={form.jenis_kelamin} onChange={(e) => setForm({ ...form, jenis_kelamin: e.target.value as 'putra' | 'putri' })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-pondok-600">
                <option value="putra">Putra</option>
                <option value="putri">Putri</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Lengkap</label>
            <input required value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-pondok-600" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">No. HP</label>
              <input value={form.no_hp} onChange={(e) => setForm({ ...form, no_hp: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-pondok-600" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Status Kepegawaian</label>
              <select value={form.status_kepegawaian} onChange={(e) => setForm({ ...form, status_kepegawaian: e.target.value as 'tetap' | 'honorer' | 'kontrak' | 'pengabdian' })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-pondok-600">
                <option value="tetap">Tetap</option>
                <option value="honorer">Honorer</option>
                <option value="kontrak">Kontrak</option>
                <option value="pengabdian">Pengabdian</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Mata Pelajaran yang Diampu</label>
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 p-3">
              {lookups?.mata_pelajarans.map((m) => (
                <label key={m.id} className="inline-flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.mata_pelajaran_ids.includes(m.id)}
                    onChange={() => toggleMapel(m.id)}
                    className="h-4 w-4 rounded border-slate-300 text-pondok-700"
                  />
                  <span>{m.nama}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Foto Guru (JPG/PNG/WEBP, maks 2 MB)</label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setFotoFile(e.target.files?.[0] ?? null)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="h-4 w-4 rounded border-slate-300 text-pondok-700" />
            <span>Status Guru Aktif</span>
          </label>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Batal</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-pondok-800 px-4 py-2 text-sm font-semibold text-white hover:bg-pondok-900 disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Simpan</span>
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Hapus Data Guru"
        message={`Apakah Anda yakin ingin menghapus "${deleting?.nama}"?`}
        loading={deleteLoading}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleting(null)}
      />
    </DashboardLayout>
  )
}
