import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Camera, Eye, EyeOff, KeyRound, Loader2, Trash2, ZoomIn } from 'lucide-react'
import { ImageLightbox } from '../ui/ImageLightbox'
import { Modal } from '../ui/Modal'
import { useAuth } from '../../hooks/useAuth'
import { useToast } from '../../hooks/useToast'
import { extractApiErrorMessage } from '../../services/api'
import { deleteProfileAvatarRequest, updateProfileRequest } from '../../services/authService'
import { ROLE_LABELS } from '../../types/auth'

interface ProfileModalProps {
  open: boolean
  onClose: () => void
}

export function ProfileModal({ open, onClose }: ProfileModalProps) {
  const { user, updateUser } = useAuth()
  const toast = useToast()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [showPasswordSection, setShowPasswordSection] = useState(false)
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [avatarLoadError, setAvatarLoadError] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deletingAvatar, setDeletingAvatar] = useState(false)
  const [lightboxOpen, setLightboxOpen] = useState(false)

  useEffect(() => {
    if (!open || !user) return
    setName(user.name)
    setUsername(user.username ?? '')
    setEmail(user.email)
    setCurrentPassword('')
    setPassword('')
    setPasswordConfirmation('')
    setShowPasswordSection(false)
    setShowCurrentPassword(false)
    setShowNewPassword(false)
    setShowConfirmPassword(false)
    setAvatarFile(null)
    setAvatarLoadError(false)
    setLightboxOpen(false)
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
  }, [open, user])

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  if (!user) return null

  const initials = user.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

  const usernameInvalid = username !== '' && !/^[A-Za-z0-9_-]+$/.test(username)
  const displayedAvatar = previewUrl ?? (!avatarLoadError ? user.avatar_url ?? null : null)
  const canDeleteAvatar = Boolean(previewUrl || (user.has_avatar && user.avatar_url))

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Format tidak didukung', 'Gunakan gambar JPG, PNG, atau WebP.')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Ukuran terlalu besar', 'Ukuran foto maksimal 2 MB.')
      return
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setAvatarFile(file)
    setPreviewUrl(URL.createObjectURL(file))
    setAvatarLoadError(false)
  }

  const handleDeleteAvatar = async () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
      setPreviewUrl(null)
      setAvatarFile(null)
      return
    }

    setDeletingAvatar(true)
    try {
      const res = await deleteProfileAvatarRequest()
      updateUser(res.user)
      setAvatarLoadError(false)
      setLightboxOpen(false)
      toast.success('Berhasil', 'Foto profil berhasil dihapus.')
    } catch (err) {
      toast.error('Gagal menghapus foto', extractApiErrorMessage(err))
    } finally {
      setDeletingAvatar(false)
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()

    if (usernameInvalid) {
      toast.error('Username tidak valid', 'Gunakan hanya huruf, angka, tanda hubung (-), dan garis bawah (_) tanpa spasi.')
      return
    }

    if (password && password !== passwordConfirmation) {
      toast.error('Konfirmasi tidak cocok', 'Password baru dan konfirmasi password harus sama.')
      return
    }

    const formData = new FormData()
    formData.append('name', name.trim())
    formData.append('username', username.trim())
    formData.append('email', email.trim())

    if (avatarFile) {
      formData.append('avatar', avatarFile)
    }

    if (password) {
      formData.append('current_password', currentPassword)
      formData.append('password', password)
      formData.append('password_confirmation', passwordConfirmation)
    }

    setSaving(true)
    try {
      const res = await updateProfileRequest(formData)
      updateUser(res.user)
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
        setPreviewUrl(null)
      }
      setAvatarFile(null)
      setAvatarLoadError(false)
      toast.success('Profil diperbarui', res.message)
      onClose()
    } catch (err) {
      toast.error('Gagal menyimpan profil', extractApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Modal open={open} title="Profil Saya" size="lg" onClose={onClose}>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row">
            {displayedAvatar ? (
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                title="Klik untuk memperbesar foto"
                className="group relative h-20 w-20 shrink-0 cursor-zoom-in overflow-hidden rounded-full border-2 border-pondok-200 bg-pondok-800 shadow-sm"
              >
                <img
                  src={displayedAvatar}
                  alt={user.name}
                  className="h-full w-full object-cover"
                  onError={() => {
                    if (!previewUrl) setAvatarLoadError(true)
                  }}
                />
                <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white opacity-0 transition group-hover:opacity-100">
                  <ZoomIn className="h-5 w-5" />
                </span>
              </button>
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-pondok-200 bg-pondok-800 text-xl font-bold text-white shadow-sm">
                {initials || 'US'}
              </div>
            )}

          <div className="flex-1 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <p className="text-sm font-bold text-slate-900">{user.name}</p>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                {ROLE_LABELS[user.role]}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">JPG, PNG, atau WebP maksimal 2 MB.</p>

            <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-pondok-200 bg-white px-3 py-1.5 text-xs font-semibold text-pondok-800 transition hover:bg-emerald-50"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>{displayedAvatar ? 'Ganti Foto' : 'Pilih Foto'}</span>
              </button>

              {canDeleteAvatar && (
                <button
                  type="button"
                  onClick={() => void handleDeleteAvatar()}
                  disabled={deletingAvatar}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
                >
                  {deletingAvatar ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  <span>{previewUrl ? 'Batalkan Pilihan' : 'Hapus Foto'}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-name" className="mb-1 block text-xs font-semibold text-slate-700">
              Nama Lengkap <span className="text-rose-500">*</span>
            </label>
            <input
              id="profile-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-pondok-600"
            />
          </div>

          <div>
            <label htmlFor="profile-username" className="mb-1 block text-xs font-semibold text-slate-700">
              Username <span className="font-normal text-slate-400">(opsional, tanpa spasi)</span>
            </label>
            <input
              id="profile-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Contoh: admin_pondok"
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

          <div className="sm:col-span-2">
            <label htmlFor="profile-email" className="mb-1 block text-xs font-semibold text-slate-700">
              Email <span className="text-rose-500">*</span>
            </label>
            <input
              id="profile-email"
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-pondok-600"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <button
            type="button"
            onClick={() => setShowPasswordSection((v) => !v)}
            className="flex w-full items-center justify-between text-left"
          >
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800">
              <KeyRound className="h-4 w-4 text-pondok-700" />
              <span>Ubah Password (Opsional)</span>
            </span>
            <span className="text-xs font-medium text-pondok-700">
              {showPasswordSection ? 'Tutup' : 'Ubah'}
            </span>
          </button>

          {showPasswordSection && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="profile-current-password" className="mb-1 block text-xs font-semibold text-slate-700">
                  Password Saat Ini
                </label>
                <div className="relative">
                  <input
                    id="profile-current-password"
                    type={showCurrentPassword ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Masukkan password saat ini"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-10 pl-3 text-sm outline-none focus:border-pondok-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword((v) => !v)}
                    aria-label={showCurrentPassword ? 'Sembunyikan password saat ini' : 'Lihat password saat ini'}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                  >
                    {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="profile-new-password" className="mb-1 block text-xs font-semibold text-slate-700">
                  Password Baru
                </label>
                <div className="relative">
                  <input
                    id="profile-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-10 pl-3 text-sm outline-none focus:border-pondok-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    aria-label={showNewPassword ? 'Sembunyikan password baru' : 'Lihat password baru'}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                  >
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="profile-new-password-confirm" className="mb-1 block text-xs font-semibold text-slate-700">
                  Konfirmasi Password Baru
                </label>
                <div className="relative">
                  <input
                    id="profile-new-password-confirm"
                    type={showConfirmPassword ? 'text' : 'password'}
                    minLength={8}
                    value={passwordConfirmation}
                    onChange={(e) => setPasswordConfirmation(e.target.value)}
                    placeholder="Ulangi password baru"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-10 pl-3 text-sm outline-none focus:border-pondok-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    aria-label={showConfirmPassword ? 'Sembunyikan konfirmasi password' : 'Lihat konfirmasi password'}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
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
            <span>Simpan Perubahan</span>
          </button>
        </div>
      </form>
    </Modal>

    <ImageLightbox
      open={lightboxOpen}
      src={displayedAvatar}
      alt={user.name}
      caption={`${user.name} — ${ROLE_LABELS[user.role]}`}
      onClose={() => setLightboxOpen(false)}
    />
  </>
  )
}
