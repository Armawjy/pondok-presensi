import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Edit2, Loader2, Plus, Trash2, UserPlus } from 'lucide-react'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { EmptyState } from '../../components/ui/EmptyState'
import { Modal } from '../../components/ui/Modal'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useToast } from '../../hooks/useToast'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import {
  assignSantrisToKelas,
  createKelas,
  deleteKelas,
  fetchAdminLookups,
  listKelas,
  listSantris,
  updateKelas,
} from '../../services/adminService'
import { extractApiErrorMessage } from '../../services/api'
import type { AdminLookups, KelasItem, SantriItem } from '../../types/domain'

const EMPTY_FORM = {
  kode: '',
  nama: '',
  tingkat: '',
  kelompok_gender: 'putra' as 'putra' | 'putri',
  wali_kelas_id: '',
  tahun_ajaran_id: '',
  is_active: true,
}

export function KelasManagementPage() {
  const toast = useToast()
  const [items, setItems] = useState<KelasItem[]>([])
  const [lookups, setLookups] = useState<AdminLookups | null>(null)
  const [loading, setLoading] = useState(true)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<KelasItem | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  const [assignKelas, setAssignKelas] = useState<KelasItem | null>(null)
  const [candidateSantris, setCandidateSantris] = useState<SantriItem[]>([])
  const [selectedSantriIds, setSelectedSantriIds] = useState<number[]>([])
  const [assignSaving, setAssignSaving] = useState(false)

  const [deleting, setDeleting] = useState<KelasItem | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [kelasData, lookupData] = await Promise.all([listKelas(), fetchAdminLookups()])
      setItems(kelasData)
      setLookups(lookupData)
    } catch (err) {
      toast.error('Gagal memuat kelas', extractApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const openCreate = () => {
    setEditing(null)
    setForm({
      ...EMPTY_FORM,
      tahun_ajaran_id: lookups?.tahun_ajarans.find((t) => t.is_active)?.id?.toString() || '',
    })
    setModalOpen(true)
  }

  const openEdit = (k: KelasItem) => {
    setEditing(k)
    setForm({
      kode: k.kode,
      nama: k.nama,
      tingkat: k.tingkat || '',
      kelompok_gender: k.kelompok_gender,
      wali_kelas_id: k.wali_kelas_id ? String(k.wali_kelas_id) : '',
      tahun_ajaran_id: k.tahun_ajaran_id ? String(k.tahun_ajaran_id) : '',
      is_active: k.is_active,
    })
    setModalOpen(true)
  }

  const openAssign = async (k: KelasItem) => {
    setAssignKelas(k)
    setSelectedSantriIds([])
    try {
      const res = await listSantris({ jenis_kelamin: k.kelompok_gender, per_page: 50 })
      setCandidateSantris(res.data)
      setSelectedSantriIds(res.data.filter((s) => s.kelas_id === k.id).map((s) => s.id))
    } catch (err) {
      toast.error('Gagal memuat daftar santri', extractApiErrorMessage(err))
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        ...form,
        wali_kelas_id: form.wali_kelas_id ? Number(form.wali_kelas_id) : null,
        tahun_ajaran_id: form.tahun_ajaran_id ? Number(form.tahun_ajaran_id) : null,
      }
      if (editing) {
        await updateKelas(editing.id, payload)
        toast.success('Berhasil', 'Data kelas berhasil diperbarui.')
      } else {
        await createKelas(payload)
        toast.success('Berhasil', 'Kelas baru berhasil ditambahkan.')
      }
      setModalOpen(false)
      void loadData()
    } catch (err) {
      toast.error('Gagal menyimpan', extractApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handleAssignSubmit = async () => {
    if (!assignKelas || selectedSantriIds.length === 0) return
    setAssignSaving(true)
    try {
      const res = await assignSantrisToKelas(assignKelas.id, selectedSantriIds)
      toast.success('Berhasil', res.message)
      setAssignKelas(null)
      void loadData()
    } catch (err) {
      toast.error('Gagal menempatkan santri', extractApiErrorMessage(err))
    } finally {
      setAssignSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    setDeleteLoading(true)
    try {
      await deleteKelas(deleting.id)
      toast.success('Berhasil', 'Kelas berhasil dihapus.')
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
      title="Master Data Kelas"
      subtitle="Pengelompokan kelas putra/putri, penugasan wali kelas, dan penempatan santri"
    >
      <div className="mb-5 flex justify-end">
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-pondok-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-pondok-900"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Kelas</span>
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Memuat data kelas...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white"><EmptyState /></div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((k) => (
            <div key={k.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs text-slate-400">{k.kode}</span>
                  <h3 className="text-base font-bold text-slate-900">{k.nama}</h3>
                </div>
                <StatusBadge status={k.kelompok_gender} />
              </div>

              <dl className="mt-4 space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between">
                  <dt>Wali Kelas</dt>
                  <dd className="font-semibold text-slate-900">{k.wali_kelas?.nama ?? '-'}</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Tahun Ajaran</dt>
                  <dd className="font-medium">{k.tahun_ajaran?.nama ?? '-'}</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Jumlah Santri</dt>
                  <dd className="font-bold text-pondok-800">{k.santris_count} santri</dd>
                </div>
              </dl>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => void openAssign(k)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-pondok-800 hover:bg-emerald-100"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Tempatkan Santri</span>
                </button>
                <div className="flex gap-1">
                  <button type="button" onClick={() => openEdit(k)} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100">
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => setDeleting(k)} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} title={editing ? 'Edit Kelas' : 'Tambah Kelas Baru'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Kode Kelas</label>
              <input required value={form.kode} onChange={(e) => setForm({ ...form, kode: e.target.value })} placeholder="contoh: 9A-PA" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-pondok-600" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Kelompok Gender</label>
              <select value={form.kelompok_gender} onChange={(e) => setForm({ ...form, kelompok_gender: e.target.value as 'putra' | 'putri' })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-pondok-600">
                <option value="putra">Putra</option>
                <option value="putri">Putri</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Kelas</label>
              <input required value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} placeholder="contoh: IX-A Putra" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-pondok-600" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Tingkat</label>
              <input value={form.tingkat} onChange={(e) => setForm({ ...form, tingkat: e.target.value })} placeholder="VII / VIII / IX" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-pondok-600" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Wali Kelas</label>
              <select value={form.wali_kelas_id} onChange={(e) => setForm({ ...form, wali_kelas_id: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-pondok-600">
                <option value="">— Belum Ditugaskan —</option>
                {lookups?.gurus.map((g) => <option key={g.id} value={g.id}>{g.nama}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Tahun Ajaran</label>
              <select value={form.tahun_ajaran_id} onChange={(e) => setForm({ ...form, tahun_ajaran_id: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-pondok-600">
                <option value="">— Pilih —</option>
                {lookups?.tahun_ajarans.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Batal</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-pondok-800 px-4 py-2 text-sm font-semibold text-white hover:bg-pondok-900 disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Simpan</span>
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={assignKelas !== null}
        title={`Penempatan Santri — ${assignKelas?.nama ?? ''}`}
        subtitle={`Hanya menampilkan santri kelompok ${assignKelas?.kelompok_gender ?? ''}.`}
        onClose={() => setAssignKelas(null)}
      >
        <div className="space-y-2">
          {candidateSantris.map((s) => (
            <label key={s.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm hover:bg-slate-50">
              <span className="inline-flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={selectedSantriIds.includes(s.id)}
                  onChange={() =>
                    setSelectedSantriIds((prev) =>
                      prev.includes(s.id) ? prev.filter((x) => x !== s.id) : [...prev, s.id],
                    )
                  }
                  className="h-4 w-4 rounded border-slate-300 text-pondok-700"
                />
                <span className="font-medium text-slate-900">{s.nama_lengkap}</span>
              </span>
              <span className="text-xs text-slate-500">{s.kelas?.nama ?? 'Belum ada kelas'}</span>
            </label>
          ))}
        </div>
        <div className="mt-5 flex justify-end gap-2.5">
          <button type="button" onClick={() => setAssignKelas(null)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Batal</button>
          <button
            type="button"
            disabled={assignSaving || selectedSantriIds.length === 0}
            onClick={() => void handleAssignSubmit()}
            className="inline-flex items-center gap-2 rounded-xl bg-pondok-800 px-4 py-2 text-sm font-semibold text-white hover:bg-pondok-900 disabled:opacity-60"
          >
            {assignSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Simpan ({selectedSantriIds.length} santri)</span>
          </button>
        </div>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Hapus Kelas"
        message={`Hapus kelas "${deleting?.nama}"?`}
        loading={deleteLoading}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleting(null)}
      />
    </DashboardLayout>
  )
}
