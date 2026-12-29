import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react'
import { APP_NAME, APP_VERSION } from '../config/appVersion'
import { AUTO_LOGOUT_NOTICE_KEY } from '../contexts/AuthContext'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { extractApiErrorMessage } from '../services/api'
import { ROLE_LABELS } from '../types/auth'

export function LoginPage() {
  const currentYear = new Date().getFullYear()
  const { login } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [loginInput, setLoginInput] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [sessionNotice, setSessionNotice] = useState<string | null>(null)

  useEffect(() => {
    try {
      const notice = window.sessionStorage.getItem(AUTO_LOGOUT_NOTICE_KEY)
      if (notice) {
        setSessionNotice(notice)
        window.sessionStorage.removeItem(AUTO_LOGOUT_NOTICE_KEY)
      }
    } catch {
      // ignore storage errors
    }
  }, [])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMessage(null)
    setSessionNotice(null)

    if (!loginInput.trim() || !password) {
      setErrorMessage('Email/username dan kata sandi wajib diisi.')
      return
    }

    setSubmitting(true)
    try {
      const user = await login({
        login: loginInput.trim(),
        password,
        remember: false,
      })
      toast.success(
        `Selamat datang, ${user.name}`,
        `Masuk sebagai ${ROLE_LABELS[user.role]}.`,
      )
      navigate(user.redirect_to, { replace: true })
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Email/username atau kata sandi tidak sesuai.'),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-12">
      <section className="pesantren-pattern relative hidden flex-col justify-between overflow-hidden p-12 text-white lg:col-span-6 lg:flex xl:col-span-7">
        <div className="relative z-10 flex w-full items-center justify-center gap-5">
          <img
            src="/logo-pondok.png"
            alt="Logo Pondok Pesantren Ulul Albab"
            className="h-36 w-36 shrink-0 object-contain drop-shadow-md xl:h-40 xl:w-40"
          />
          <div className="text-left">
            <p className="text-2xl font-bold tracking-tight">Sistem Informasi Presensi</p>
            <p className="mt-0.5 text-base font-medium text-emerald-100/90">
              Pondok Pesantren Ulul Albab Makassar
            </p>
          </div>
        </div>

        <div className="relative z-10 mx-auto max-w-xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-emerald-50 backdrop-blur">
            <ShieldCheck className="h-3.5 w-3.5" />
            Autentikasi Terpadu Berbasis Role
          </span>
          <h1 className="mt-6 text-4xl leading-tight font-bold tracking-tight xl:text-5xl">
            Manajemen Kehadiran &amp; Ibadah Santri yang Akurat dan Aman
          </h1>
          <p className="mt-4 text-base leading-relaxed text-emerald-100/85">
            Satu portal login terintegrasi untuk Administrator, Kepala Sekolah, Guru/Ustadz, dan
            Santri. Seluruh hak akses diverifikasi langsung oleh server melalui Laravel Sanctum
            dan Spatie Permission.
          </p>

          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: 'Admin', desc: 'Kelola sistem' },
              { label: 'Kepsek', desc: 'Monitoring' },
              { label: 'Guru', desc: 'Absen & scan' },
              { label: 'Santri', desc: 'QR & riwayat' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur"
              >
                <p className="text-sm font-semibold text-white">{item.label}</p>
                <p className="mt-0.5 text-xs text-emerald-100/75">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-center text-xs text-emerald-100/75">
          © {currentYear} {APP_NAME} · {APP_VERSION}
        </p>
      </section>

      <section className="flex flex-col items-center justify-center p-6 sm:p-10 lg:col-span-6 xl:col-span-5">
        <div className="w-full max-w-md">
          <div className="mb-6 flex flex-col items-center text-center lg:hidden">
            <img
              src="/logo-pondok.png"
              alt="Logo Pondok Pesantren Ulul Albab"
              className="h-28 w-28 shrink-0 object-contain drop-shadow-sm"
            />
            <div className="mt-3">
              <p className="text-lg font-bold tracking-tight text-slate-900">
                Pondok Pesantren Ulul Albab
              </p>
              <p className="mt-0.5 text-xs font-medium text-slate-500">
                Makassar · Portal Login Terpadu
              </p>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-7 shadow-xl shadow-slate-900/5 sm:p-9">
            <div className="text-center lg:text-left">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">Masuk ke Akun</h2>
              <p className="mt-1.5 text-sm text-slate-500">
                Gunakan email atau username yang telah terdaftar di sistem.
              </p>
            </div>

            {sessionNotice && !errorMessage && (
              <div
                className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
                role="status"
              >
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>{sessionNotice}</span>
              </div>
            )}

            {errorMessage && (
              <div
                className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
                role="alert"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
              <div>
                <label
                  htmlFor="login"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Email atau Username
                </label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login"
                    name="login"
                    type="text"
                    autoComplete="username"
                    value={loginInput}
                    onChange={(event) => setLoginInput(event.target.value)}
                    placeholder="contoh: admin@pondok.test"
                    disabled={submitting}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 transition outline-none placeholder:text-slate-400 focus:border-pondok-600 focus:ring-3 focus:ring-pondok-600/15 disabled:bg-slate-50"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Masukkan kata sandi"
                    disabled={submitting}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-11 pl-10 text-sm text-slate-900 transition outline-none placeholder:text-slate-400 focus:border-pondok-600 focus:ring-3 focus:ring-pondok-600/15 disabled:bg-slate-50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-pondok-800 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-pondok-900 focus:ring-3 focus:ring-pondok-600/25 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{submitting ? 'Memverifikasi...' : 'Masuk'}</span>
              </button>
            </form>

            <p className="mt-6 text-center text-xs leading-relaxed text-slate-500">
              Anda akan diarahkan otomatis ke dashboard sesuai peran akun yang terverifikasi.
            </p>
          </div>

          <p className="mt-5 text-center text-xs text-slate-400 lg:hidden">
            © {currentYear} {APP_NAME} · {APP_VERSION}
          </p>
        </div>
      </section>
    </div>
  )
}
