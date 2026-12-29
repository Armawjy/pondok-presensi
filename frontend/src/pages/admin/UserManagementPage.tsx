import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Eye, EyeOff, KeyRound, Loader2, Plus, Power, Search, Trash2 } from 'lucide-react'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { EmptyState } from '../../components/ui/EmptyState'
import { Modal } from '../../components/ui/Modal'
import { Pagination } from '../../components/ui/Pagination'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useToast } from '../../hooks/useToast'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import {
  createUser,
  deleteUser,
  fetchAdminLookups,
  listUsers,
  resetUserPassword,
  toggleUserActive,
} from '../../services/adminService'
import { extractApiErrorMessage } from '../../services/api'
import type { AdminLookups, ManagedUserItem, PaginationMeta } from '../../types/domain'

export function UserManagementPage() {
  const toast = useToast()
  const [items, setItems] = useState<ManagedUserItem[]>([])
  const [meta, setMeta] = useState<PaginationMeta>({ current_page: 1, last_page: 1, per_page: 12, total: 0 })
  const [lookups, setLookups] = useState<AdminLookups | null>(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [page, setPage] = useState(1)

  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    role: 'santri' as 'admin' | 'kepsek' | 'guru' | 'santri',
    guru_id: '',
    santri_id: '',
  })
  const [autoFilled, setAutoFilled] = useState({ name: '', username: '' })
  const [saving, setSaving] = useState(false)

  const suggestUsername = (fullName: string) =>
    fullName
      .toLowerCase()
      .replace(/[^a-z0-9\s_-]+/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 40)

  const usernameInvalid = form.username !== '' && !/^[A-Za-z0-9_-]+$/.test(form.username)

  const [resetTarget, setResetTarget] = useState<ManagedUserItem | null>(null)
  const [resetPass, setResetPass] = useState({ password: '', password_confirmation: '' })
  const [showCreatePassword, setShowCreatePassword] = useState(false)
  const [showResetPassword, setShowResetPassword] = useState(false)
  const [showResetConfirmPassword, setShowResetConfirmPassword] = useState(false)

  const [deleting, setDeleting] = useState<ManagedUserItem | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [res, l] = await Promise.all([
        listUsers({ page, per_page: 12, search: search || undefined, role: roleFilter || undefined }),
        fetchAdminLookups(),
      ])
      setItems(res.data)
      setMeta(res.meta)
      setLookups(l)
    } catch (err) {
      toast.error('Gagal memuat pengguna', extractApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [page, search, roleFilter, toast])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await createUser({
        ...form,
        username: form.username || null,
        guru_id: form.role === 'guru' && form.guru_id ? Number(form.guru_id) : null,
        santri_id: form.role === 'santri' && form.santri_id ? Number(form.santri_id) : null,
      })
      toast.success('Berhasil', 'Akun pengguna baru berhasil dibuat.')
      setCreateOpen(false)
      setForm({ name: '', username: '', email: '', password: '', role: 'santri', guru_id: '', santri_id: '' })
      setAutoFilled({ name: '', username: '' })
      void loadData()
    } catch (err) {
      toast.error('Gagal membuat akun', extractApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handleReset = async (e: FormEvent) => {
    e.preventDefault()
    if (!resetTarget) return
    setSaving(true)
    try {
      await resetUserPassword(resetTarget.id, resetPass)
      toast.success('Berhasil', `Password ${resetTarget.email} berhasil direset.`)
      setResetTarget(null)
      setResetPass({ password: '', password_confirmation: '' })
    } catch (err) {
      toast.error('Gagal reset password', extractApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handleToggle = async (u: ManagedUserItem) => {
    try {
      await toggleUserActive(u.id)
      toast.success('Berhasil', 'Status akun diperbarui.')
      void loadData()
    } catch (err) {
      toast.error('Gagal', extractApiErrorMessage(err))
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    setDeleteLoading(true)
    try {
      await deleteUser(deleting.id)
      toast.success('Berhasil', 'Akun dihapus.')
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
      title="Manajemen User"
      subtitle="Buat akun admin, kepsek, guru, santri, hubungkan profil, reset password, dan kelola status aktif"
    >
      <div className="mb-5 grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4 lg:flex lg:items-center lg:gap-3">
        <div className="relative col-span-2 min-w-0 lg:col-span-1 lg:max-w-sm lg:flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="Cari nama, username, atau email..."
            className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-xs outline-none focus:border-pondok-600 sm:text-sm"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => { setRoleFilter(e.target.value); setPage(1) }}
          className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs outline-none focus:border-pondok-600 sm:px-3 sm:text-sm lg:w-auto"
        >
          <option value="">Semua Role</option>
          <option value="admin">Admin</option>
          <option value="kepsek">Kepala Sekolah</option>
          <option value="guru">Guru</option>
          <option value="santri">Santri</option>
        </select>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-pondok-800 px-3 py-2 text-xs font-semibold text-white hover:bg-pondok-900 sm:gap-2 sm:px-4 sm:text-sm lg:ml-auto lg:w-auto lg:shrink-0"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Tambah User</span>
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Memuat daftar akun...</div>
        ) : items.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Pengguna</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Tautan Profil</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3">
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.email} {u.username ? `(@${u.username})` : ''}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold uppercase text-slate-700">{u.role}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {u.guru ? `Guru: ${u.guru.nama}` : u.santri ? `Santri: ${u.santri.nama_lengkap}` : '-'}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={u.is_active ? 'aktif' : 'nonaktif'} /></td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button type="button" title="Reset Password" onClick={() => setResetTarget(u)} className="rounded-lg p-1.5 text-pondok-700 hover:bg-emerald-50">
                          <KeyRound className="h-4 w-4" />
                        </button>
                        <button type="button" title="Aktif / Nonaktif" onClick={() => void handleToggle(u)} className="rounded-lg p-1.5 text-amber-700 hover:bg-amber-50">
                          <Power className="h-4 w-4" />
                        </button>
                        <button type="button" title="Hapus" onClick={() => setDeleting(u)} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50">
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
        open={createOpen}
        title="Tambah Akun Pengguna"
        onClose={() => {
          setCreateOpen(false)
          setShowCreatePassword(false)
        }}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="user-name" className="mb-1 block text-xs font-semibold text-slate-700">
                Nama Lengkap <span className="text-rose-500">*</span>
              </label>
              <input
                id="user-name"
                required
                placeholder="Contoh: Arma Wijaya"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-pondok-600"
              />
            </div>

            <div>
              <label htmlFor="user-username" className="mb-1 block text-xs font-semibold text-slate-700">
                Username <span className="font-normal text-slate-400">(opsional, tanpa spasi)</span>
              </label>
              <input
                id="user-username"
                placeholder="Contoh: arma_wijaya atau ridwan123"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${
                  usernameInvalid
                    ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
                    : 'border-slate-300 focus:border-pondok-600'
                }`}
              />
              <p className={`mt-1 text-[11px] ${usernameInvalid ? 'text-rose-600' : 'text-slate-500'}`}>
                {usernameInvalid
                  ? 'Username hanya boleh huruf, angka, tanda hubung (-), dan garis bawah (_) tanpa spasi.'
                  : 'Hanya huruf, angka, - dan _ (tanpa spasi).'}
              </p>
            </div>

            <div>
              <label htmlFor="user-email" className="mb-1 block text-xs font-semibold text-slate-700">
                Email <span className="text-rose-500">*</span>
              </label>
              <input
                id="user-email"
                required
                type="email"
                placeholder="Contoh: arma@pondok.test"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-pondok-600"
              />
            </div>

            <div>
              <label htmlFor="user-password" className="mb-1 block text-xs font-semibold text-slate-700">
                Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="user-password"
                  required
                  type={showCreatePassword ? 'text' : 'password'}
                  minLength={8}
                  placeholder="Minimal 8 karakter"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 py-2 pr-10 pl-3 text-sm outline-none focus:border-pondok-600"
                />
                <button
                  type="button"
                  onClick={() => setShowCreatePassword((v) => !v)}
                  aria-label={showCreatePassword ? 'Sembunyikan password' : 'Lihat password'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                >
                  {showCreatePassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="user-role" className="mb-1 block text-xs font-semibold text-slate-700">
              Role <span className="text-rose-500">*</span>
            </label>
            <select
              id="user-role"
              value={form.role}
              onChange={(e) =>
                setForm({
                  ...form,
                  role: e.target.value as 'admin' | 'kepsek' | 'guru' | 'santri',
                  guru_id: '',
                  santri_id: '',
                })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-pondok-600"
            >
              <option value="admin">Admin</option>
              <option value="kepsek">Kepala Sekolah</option>
              <option value="guru">Guru</option>
              <option value="santri">Santri</option>
            </select>
          </div>

          {form.role === 'guru' && (
            <div>
              <label htmlFor="user-guru-link" className="mb-1 block text-xs font-semibold text-slate-700">
                Hubungkan dengan Data Guru <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <select
                id="user-guru-link"
                value={form.guru_id}
                onChange={(e) => {
                  const id = e.target.value
                  const picked = lookups?.unlinked_gurus.find((g) => String(g.id) === id)
                  if (picked) {
                    const nextUser = suggestUsername(picked.nama)
                    const shouldFillName = !form.name || form.name === autoFilled.name
                    const shouldFillUsername = !form.username || form.username === autoFilled.username
                    setForm({
                      ...form,
                      guru_id: id,
                      name: shouldFillName ? picked.nama : form.name,
                      username: shouldFillUsername ? nextUser : form.username,
                    })
                    setAutoFilled({
                      name: shouldFillName ? picked.nama : autoFilled.name,
                      username: shouldFillUsername ? nextUser : autoFilled.username,
                    })
                  } else {
                    setForm({ ...form, guru_id: id })
                  }
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-pondok-600"
              >
                <option value="">— Hubungkan dengan Data Guru (Opsional) —</option>
                {lookups?.unlinked_gurus.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nama} ({g.nip})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                {lookups && lookups.unlinked_gurus.length > 0
                  ? 'Hanya menampilkan data guru yang belum memiliki akun login. Memilih data akan otomatis mengisi nama & saran username.'
                  : 'Semua data guru saat ini sudah memiliki akun login. Tambahkan data guru baru di Master Guru jika diperlukan.'}
              </p>
            </div>
          )}

          {form.role === 'santri' && (
            <div>
              <label htmlFor="user-santri-link" className="mb-1 block text-xs font-semibold text-slate-700">
                Hubungkan dengan Data Santri <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <select
                id="user-santri-link"
                value={form.santri_id}
                onChange={(e) => {
                  const id = e.target.value
                  const picked = lookups?.unlinked_santris.find((s) => String(s.id) === id)
                  if (picked) {
                    const nextUser = suggestUsername(picked.nama_lengkap)
                    const shouldFillName = !form.name || form.name === autoFilled.name
                    const shouldFillUsername = !form.username || form.username === autoFilled.username
                    setForm({
                      ...form,
                      santri_id: id,
                      name: shouldFillName ? picked.nama_lengkap : form.name,
                      username: shouldFillUsername ? nextUser : form.username,
                    })
                    setAutoFilled({
                      name: shouldFillName ? picked.nama_lengkap : autoFilled.name,
                      username: shouldFillUsername ? nextUser : autoFilled.username,
                    })
                  } else {
                    setForm({ ...form, santri_id: id })
                  }
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-pondok-600"
              >
                <option value="">— Hubungkan dengan Data Santri (Opsional) —</option>
                {lookups?.unlinked_santris.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama_lengkap} ({s.nis})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                {lookups && lookups.unlinked_santris.length > 0
                  ? 'Hanya menampilkan data santri yang belum memiliki akun login (misalnya santri baru seperti Arma Wijaya). Memilih data akan otomatis mengisi nama & saran username.'
                  : 'Semua data santri saat ini sudah memiliki akun login. Tambahkan santri baru di Master Santri jika diperlukan.'}
              </p>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">Batal</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-pondok-800 px-4 py-2 text-sm font-semibold text-white hover:bg-pondok-900 disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Simpan</span>
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={resetTarget !== null}
        title={`Reset Password — ${resetTarget?.email ?? ''}`}
        size="md"
        onClose={() => {
          setResetTarget(null)
          setShowResetPassword(false)
          setShowResetConfirmPassword(false)
        }}
      >
        <form onSubmit={handleReset} className="space-y-4">
          <div>
            <label htmlFor="reset-password" className="mb-1 block text-xs font-semibold text-slate-700">Password Baru</label>
            <div className="relative">
              <input id="reset-password" required type={showResetPassword ? 'text' : 'password'} minLength={8} placeholder="Minimal 8 karakter" value={resetPass.password} onChange={(e) => setResetPass({ ...resetPass, password: e.target.value })} className="w-full rounded-xl border border-slate-300 py-2 pr-10 pl-3 text-sm outline-none focus:border-pondok-600" />
              <button
                type="button"
                onClick={() => setShowResetPassword((v) => !v)}
                aria-label={showResetPassword ? 'Sembunyikan password baru' : 'Lihat password baru'}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              >
                {showResetPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="reset-password-confirm" className="mb-1 block text-xs font-semibold text-slate-700">Konfirmasi Password Baru</label>
            <div className="relative">
              <input id="reset-password-confirm" required type={showResetConfirmPassword ? 'text' : 'password'} minLength={8} placeholder="Ulangi password baru" value={resetPass.password_confirmation} onChange={(e) => setResetPass({ ...resetPass, password_confirmation: e.target.value })} className="w-full rounded-xl border border-slate-300 py-2 pr-10 pl-3 text-sm outline-none focus:border-pondok-600" />
              <button
                type="button"
                onClick={() => setShowResetConfirmPassword((v) => !v)}
                aria-label={showResetConfirmPassword ? 'Sembunyikan konfirmasi password' : 'Lihat konfirmasi password'}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              >
                {showResetConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setResetTarget(null)
                setShowResetPassword(false)
                setShowResetConfirmPassword(false)
              }}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm"
            >
              Batal
            </button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-pondok-800 px-4 py-2 text-sm font-semibold text-white">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Reset Password</span>
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Hapus Akun Pengguna"
        message={`Hapus akun "${deleting?.email}"?`}
        loading={deleteLoading}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleting(null)}
      />
    </DashboardLayout>
  )
}
