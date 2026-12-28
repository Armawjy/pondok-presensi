import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ShieldAlert } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { ROLE_LABELS } from '../types/auth'

export function UnauthorizedPage() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const handleBack = () => {
    if (user) {
      navigate(user.redirect_to, { replace: true })
    } else {
      navigate('/login', { replace: true })
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-lg shadow-slate-900/5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <p className="mt-5 text-xs font-semibold tracking-wider text-rose-600 uppercase">
          Error 403 — Akses Ditolak
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Halaman Tidak Dapat Diakses</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          {user
            ? `Akun Anda masuk sebagai ${ROLE_LABELS[user.role]} dan tidak memiliki izin untuk membuka halaman ini.`
            : 'Anda tidak memiliki izin untuk membuka halaman ini.'}
        </p>
        <button
          type="button"
          onClick={handleBack}
          className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-pondok-800 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-pondok-900"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{user ? 'Kembali ke Dashboard Saya' : 'Ke Halaman Login'}</span>
        </button>
      </div>
    </div>
  )
}
