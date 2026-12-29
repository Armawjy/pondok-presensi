import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Edit2, Loader2, Plus, QrCode, RefreshCw, Search, Trash2 } from 'lucide-react'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { EmptyState } from '../../components/ui/EmptyState'
import { Modal } from '../../components/ui/Modal'
import { Pagination } from '../../components/ui/Pagination'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useToast } from '../../hooks/useToast'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import {
  createSantri,
  deleteSantri,
  fetchAdminLookups,
  listSantris,
  regenerateSantriQr,
  updateSantri,
} from '../../services/adminService'
import { extractApiErrorMessage } from '../../services/api'
import type { AdminLookups, PaginationMeta, SantriItem } from '../../types/domain'

const EMPTY_FORM = {
  nis: '',
  nama_lengkap: '',
  jenis_kelamin: 'putra' as 'putra' | 'putri',
  kelas_id: '',
  no_hp_wali: '',
  status_aktif: true,
}

export function SantriManagementPage() {
  const toast = useToast()
  const [items, setItems] = useState<SantriItem[]>([])
  const [meta, setMeta] = useState<PaginationMeta>({ current_page: 1, last_page: 1, per_page: 10, total: 0 })
  const [lookups, setLookups] = useState<AdminLookups | null>(null)
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [kelasFilter, setKelasFilter] = useState('')
  const [genderFilter, setGenderFilter] = useState('')
  const [page, setPage] = useState(1)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<SantriItem | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [fotoFile, setFotoFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)

  const [deleting, setDeleting] = useState<SantriItem | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await listSantris({
        page,
        per_page: 10,
        search: search || undefined,
        kelas_id: kelasFilter || undefined,
        jenis_kelamin: genderFilter || undefined,
      })
      setItems(res.data)
      setMeta(res.meta)
    } catch (err) {
      toast.error('Gagal memuat santri', extractApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [page, search, kelasFilter, genderFilter, toast])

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

  const openEdit = (santri: SantriItem) => {
    setEditing(santri)
    setForm({
      nis: santri.nis,
      nama_lengkap: santri.nama_lengkap,
      jenis_kelamin: santri.jenis_kelamin,
      kelas_id: santri.kelas_id ? String(santri.kelas_id) : '',
      no_hp_wali: santri.no_hp_wali || '',
      status_aktif: santri.status_aktif,
    })
    setFotoFile(null)
    setModalOpen(true)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      let body: FormData | Record<string, unknown>
      if (fotoFile) {
        const fd = new FormData()
        fd.append('nis', form.nis)
        fd.append('nama_lengkap', form.nama_lengkap)
        fd.append('jenis_kelamin', form.jenis_kelamin)
        if (form.kelas_id) fd.append('kelas_id', form.kelas_id)
        if (form.no_hp_wali) fd.append('no_hp_wali', form.no_hp_wali)
        fd.append('status_aktif', form.status_aktif ? '1' : '0')
        fd.append('foto', fotoFile)
        body = fd
      } else {
        body = {
          ...form,
          kelas_id: form.kelas_id ? Number(form.kelas_id) : null,
        }
      }
      if (editing) {
        await updateSantri(editing.id, body)
        toast.success('Berhasil', 'Data santri berhasil diperbarui.')
      } else {
        await createSantri(body)
        toast.success('Berhasil', 'Santri baru ditambahkan beserta QR token aktif.')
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
      await deleteSantri(deleting.id)
      toast.success('Berhasil', 'Data santri berhasil dihapus.')
      setDeleting(null)
      void loadData()
    } catch (err) {
      toast.error('Gagal menghapus', extractApiErrorMessage(err))
    } finally {
      setDeleteLoading(false)
    }
  }

  const handleRegenerateQr = async (santri: SantriItem) => {
    try {
      await regenerateSantriQr(santri.id)
      toast.success('Token QR Diregenerasi', `Token baru dibuat untuk ${santri.nama_lengkap}.`)
      void loadData()
    } catch (err) {
      toast.error('Gagal regenerasi QR', extractApiErrorMessage(err))
    }
  }

  const filteredKelasOptions = lookups?.kelas.filter((k) => k.kelompok_gender === form.jenis_kelamin) ?? []

  return (
    <DashboardLayout
      title="Master Data Santri"
      subtitle="Kelola data santri putra/putri, penempatan kelas, dan token QR unik"
    >
      <div className="mb-5 grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4 lg:flex lg:items-center lg:gap-3">
        <div className="relative min-w-0 lg:max-w-sm lg:flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="Cari NIS / nama..."
            className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-xs outline-none focus:border-pondok-600 sm:text-sm"
          />
        </div>
        <select
          value={genderFilter}
          onChange={(e) => { setGenderFilter(e.target.value); setPage(1) }}
          className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs outline-none focus:border-pondok-600 sm:px-3 sm:text-sm lg:w-auto"
        >
          <option value="">Semua Gender</option>
          <option value="putra">Putra</option>
          <option value="putri">Putri</option>
        </select>
        <select
          value={kelasFilter}
          onChange={(e) => { setKelasFilter(e.target.value); setPage(1) }}
          className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs outline-none focus:border-pondok-600 sm:px-3 sm:text-sm lg:w-auto"
        >
          <option value="">Semua Kelas</option>
          {lookups?.kelas.map((k) => (
            <option key={k.id} value={k.id}>{k.nama}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-pondok-800 px-3 py-2 text-xs font-semibold text-white transition hover:bg-pondok-900 sm:gap-2 sm:px-4 sm:text-sm lg:ml-auto lg:w-auto lg:shrink-0"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Tambah Santri</span>
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Memuat data santri...</div>
        ) : items.length === 0 ? (
          <EmptyState title="Data santri tidak ditemukan" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">NIS / Nama</th>
                  <th className="px-4 py-3">Gender</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3">HP Wali</th>
                  <th className="px-4 py-3">Token QR</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((santri) => (
                  <tr key={santri.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        {santri.foto_url ? (
                          <img
                            src={santri.foto_url}
                            alt={santri.nama_lengkap}
                            className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-slate-200"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-xs font-bold text-pondok-800">
                            {santri.nama_lengkap.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <p className="font-semibold text-slate-900">{santri.nama_lengkap}</p>
                          <p className="font-mono text-xs text-slate-500">{santri.nis}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={santri.jenis_kelamin} /></td>
                    <td className="px-4 py-3 text-slate-700">{santri.kelas?.nama ?? '-'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{santri.no_hp_wali || '-'}</td>
                    <td className="px-4 py-3">
                      {santri.qr_token ? (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 font-mono text-[11px] font-medium text-pondok-800">
                          <QrCode className="h-3.5 w-3.5" />
                          {santri.qr_token.preview}
                        </span>
                      ) : (
                        <span className="text-xs text-rose-600">Belum ada</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={santri.status_aktif ? 'aktif' : 'nonaktif'} />
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleRegenerateQr(santri)}
                          title="Regenerasi Token QR"
                          className="rounded-lg p-1.5 text-pondok-700 hover:bg-emerald-50"
                        >
                          <RefreshCw className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(santri)}
                          title="Edit"
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(santri)}
                          title="Hapus"
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                        >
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

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Data Santri' : 'Tambah Santri Baru'}
        subtitle={editing ? `NIS ${editing.nis}` : 'Token QR unik akan dibuat otomatis.'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">NIS</label>
              <input
                required
                value={form.nis}
                onChange={(e) => setForm({ ...form, nis: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-pondok-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Jenis Kelamin</label>
              <select
                value={form.jenis_kelamin}
                onChange={(e) => setForm({ ...form, jenis_kelamin: e.target.value as 'putra' | 'putri', kelas_id: '' })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-pondok-600"
              >
                <option value="putra">Putra</option>
                <option value="putri">Putri</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Lengkap</label>
            <input
              required
              value={form.nama_lengkap}
              onChange={(e) => setForm({ ...form, nama_lengkap: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-pondok-600"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Kelas</label>
              <select
                value={form.kelas_id}
                onChange={(e) => setForm({ ...form, kelas_id: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-pondok-600"
              >
                <option value="">— Belum Ditempatkan —</option>
                {filteredKelasOptions.map((k) => (
                  <option key={k.id} value={k.id}>{k.nama}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Nomor HP Wali</label>
              <input
                value={form.no_hp_wali}
                onChange={(e) => setForm({ ...form, no_hp_wali: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-pondok-600"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Foto Santri (JPG/PNG/WEBP, maks 2 MB)</label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setFotoFile(e.target.files?.[0] ?? null)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.status_aktif}
              onChange={(e) => setForm({ ...form, status_aktif: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-pondok-700"
            />
            <span>Status Santri Aktif</span>
          </label>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-pondok-800 px-4 py-2 text-sm font-semibold text-white hover:bg-pondok-900 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Simpan</span>
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Hapus Data Santri"
        message={`Apakah Anda yakin ingin menghapus data santri "${deleting?.nama_lengkap}"?`}
        loading={deleteLoading}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleting(null)}
      />
    </DashboardLayout>
  )
}
