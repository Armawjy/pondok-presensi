import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  BookOpenCheck,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  FileBarChart2,
  FileText,
  GraduationCap,
  History,
  LayoutDashboard,
  Loader2,
  MoonStar,
  Pencil,
  Power,
  QrCode,
  School,
  Settings,
  UserCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react'
import { ProfileModal } from '../components/profile/ProfileModal'
import { APP_NAME, APP_VERSION } from '../config/appVersion'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { ROLE_LABELS, type RoleName } from '../types/auth'

interface NavItem {
  label: string
  to: string
  icon: typeof LayoutDashboard
}

const ROLE_NAV_ITEMS: Record<RoleName, NavItem[]> = {
  admin: [
    { label: 'Dashboard Admin', to: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Master Santri', to: '/admin/santri', icon: GraduationCap },
    { label: 'Master Guru', to: '/admin/guru', icon: Users },
    { label: 'Master Kelas', to: '/admin/kelas', icon: School },
    { label: 'Mapel & Jadwal', to: '/admin/akademik', icon: BookOpen },
    { label: 'Pertemuan Kelas', to: '/admin/pertemuan', icon: BookOpenCheck },
    { label: 'Jadwal Ibadah', to: '/admin/jadwal-ibadah', icon: MoonStar },
    { label: 'Cetak Kartu QR', to: '/admin/kartu-qr', icon: QrCode },
    { label: 'Izin Santri', to: '/admin/izin-santri', icon: ClipboardCheck },
    { label: 'Laporan & Export', to: '/admin/laporan', icon: FileBarChart2 },
    { label: 'Manajemen User', to: '/admin/users', icon: UserCog },
    { label: 'Pengaturan Sistem', to: '/admin/pengaturan', icon: Settings },
  ],
  kepsek: [
    { label: 'Dashboard Eksekutif', to: '/kepsek/dashboard', icon: LayoutDashboard },
    { label: 'Pertemuan Kelas', to: '/kepsek/pertemuan', icon: BookOpenCheck },
    { label: 'Persetujuan Izin Guru', to: '/kepsek/izin-guru', icon: ClipboardCheck },
    { label: 'Monitoring Laporan', to: '/kepsek/laporan', icon: FileBarChart2 },
  ],
  guru: [
    { label: 'Dashboard Guru', to: '/guru/dashboard', icon: LayoutDashboard },
    { label: 'Absen Saya (GPS)', to: '/guru/absensi', icon: UserCheck },
    { label: 'Pertemuan Kelas', to: '/guru/pertemuan', icon: BookOpenCheck },
    { label: 'Presensi Ibadah', to: '/guru/presensi-ibadah', icon: MoonStar },
    { label: 'Izin Santri', to: '/guru/izin-santri', icon: ClipboardCheck },
    { label: 'Pengajuan Izin', to: '/guru/izin', icon: FileText },
  ],
  santri: [
    { label: 'Dashboard Santri', to: '/santri/dashboard', icon: LayoutDashboard },
    { label: 'Jadwal Pelajaran', to: '/santri/jadwal', icon: CalendarDays },
    { label: 'Pertemuan Mapel', to: '/santri/pertemuan', icon: BookOpenCheck },
    { label: 'Riwayat Kehadiran', to: '/santri/riwayat-kehadiran', icon: History },
    { label: 'Kegiatan Ibadah', to: '/santri/ibadah', icon: CalendarClock },
    { label: 'Kartu QR Digital', to: '/santri/kartu-qr', icon: QrCode },
    { label: 'Pengajuan Izin', to: '/santri/izin', icon: FileText },
  ],
}

const ROLE_BADGE_STYLES: Record<RoleName, string> = {
  admin: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  kepsek: 'bg-teal-50 text-teal-800 border-teal-200',
  guru: 'bg-green-50 text-green-800 border-green-200',
  santri: 'bg-lime-50 text-lime-800 border-lime-200',
}

interface DashboardLayoutProps {
  title: string
  subtitle: string
  children: ReactNode
}

const SIDEBAR_COLLAPSED_KEY = 'pondok_sidebar_collapsed'

export function DashboardLayout({ title, subtitle, children }: DashboardLayoutProps) {
  const currentYear = new Date().getFullYear()
  const { user, logout } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1'
    } catch {
      return false
    }
  })
  const [loggingOut, setLoggingOut] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [avatarLoadError, setAvatarLoadError] = useState(false)

  useEffect(() => {
    setAvatarLoadError(false)
  }, [user?.avatar_url])

  useEffect(() => {
    if (!sidebarOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false)
    }
    window.addEventListener('keydown', handleKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', handleKey)
    }
  }, [sidebarOpen])

  if (!user) return null

  const navItems = ROLE_NAV_ITEMS[user.role]
  const roleLabel = ROLE_LABELS[user.role]
  const initials = user.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

  const handleLogout = async () => {
    setLoggingOut(true)
    try {
      await logout()
      toast.success('Berhasil keluar', 'Sesi Anda telah diakhiri dengan aman.')
      navigate('/login', { replace: true })
    } catch {
      toast.error('Gagal keluar', 'Terjadi kendala saat mengakhiri sesi.')
    } finally {
      setLoggingOut(false)
    }
  }

  const handleHamburgerClick = () => {
    if (window.innerWidth >= 1024) {
      setSidebarCollapsed((prev) => {
        const next = !prev
        try {
          window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? '1' : '0')
        } catch {
          // ignore storage errors
        }
        return next
      })
    } else {
      setSidebarOpen((prev) => !prev)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <button
        type="button"
        onClick={() => setSidebarOpen(false)}
        aria-label="Tutup menu samping"
        aria-hidden={!sidebarOpen}
        tabIndex={sidebarOpen ? 0 : -1}
        className={`fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-[2px] transition-opacity duration-300 ease-out lg:hidden ${
          sidebarOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 shrink-0 flex-col border-r border-white/10 bg-pondok-900 text-white transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:shadow-none ${
          sidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        } ${sidebarCollapsed ? 'lg:w-20' : 'lg:w-72'}`}
      >
        <div
          className={`flex h-16 items-center border-b border-white/10 px-5 transition-all duration-300 ${
            sidebarCollapsed ? 'lg:justify-center lg:px-0' : 'justify-between'
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/logo-pondok.png"
              alt="Logo Pondok Pesantren Ulul Albab"
              className="h-11 w-11 shrink-0 object-contain drop-shadow-sm"
            />
            <div
              className={`min-w-0 leading-tight transition-all duration-200 ${
                sidebarCollapsed ? 'lg:hidden' : ''
              }`}
            >
              <p className="truncate text-sm font-bold tracking-tight text-white">Pondok Pesantren</p>
              <p className="truncate text-[11px] font-medium text-emerald-200/80">Ulul Albab Makassar</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-emerald-100 transition-all duration-200 hover:rotate-90 hover:bg-white/15 active:scale-90 lg:hidden"
            aria-label="Tutup navigasi"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="no-scrollbar overscroll-contain flex-1 overflow-y-auto px-3 py-5">
          <p
            className={`mb-2 px-3 text-[11px] font-semibold tracking-wider text-emerald-200/70 uppercase ${
              sidebarCollapsed ? 'lg:hidden' : ''
            }`}
          >
            Menu {roleLabel}
          </p>
          <ul className="space-y-1">
            {navItems.map((item, idx) => {
              const Icon = item.icon
              return (
                <li
                  key={item.to}
                  className={`transition-all duration-200 ease-out lg:translate-x-0 lg:opacity-100 ${
                    sidebarOpen ? 'translate-x-0 opacity-100' : '-translate-x-3 opacity-0'
                  }`}
                  style={{
                    transitionDelay: sidebarOpen ? `${Math.min(idx * 20, 200)}ms` : '0ms',
                  }}
                >
                  <NavLink
                    to={item.to}
                    title={sidebarCollapsed ? item.label : undefined}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `group relative flex items-center rounded-xl py-2.5 text-sm font-medium transition-all duration-200 active:scale-[0.98] ${
                        sidebarCollapsed
                          ? 'gap-3 px-3.5 lg:justify-center lg:gap-0 lg:px-0'
                          : 'gap-3 px-3.5'
                      } ${
                        isActive
                          ? 'bg-white text-pondok-900 shadow-sm'
                          : `text-emerald-100 hover:bg-white/10 hover:text-white ${
                              sidebarCollapsed ? 'hover:pl-4 lg:hover:pl-0' : 'hover:pl-4'
                            }`
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span className="absolute top-1/2 left-0 h-5 w-1 -translate-y-1/2 rounded-r-full bg-pondok-600" />
                        )}
                        <Icon className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                        <span className={`truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                          {item.label}
                        </span>
                      </>
                    )}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-white/10 bg-pondok-900 px-3 text-white shadow-sm sm:px-6 lg:border-slate-200 lg:bg-white/95 lg:px-8 lg:text-slate-900 lg:shadow-none lg:backdrop-blur">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={handleHamburgerClick}
              className="group flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition-all duration-200 hover:bg-white/20 active:scale-95 lg:border-slate-200 lg:bg-white lg:text-slate-700 lg:hover:border-pondok-300 lg:hover:bg-emerald-50 lg:hover:text-pondok-800"
              aria-expanded={sidebarOpen || !sidebarCollapsed}
              aria-label="Toggle menu samping"
            >
              <span className="flex w-5 flex-col items-start gap-[4px]">
                <span
                  className={`h-[2px] origin-center rounded-full bg-current transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    sidebarOpen
                      ? 'w-5 translate-y-[6px] rotate-45'
                      : sidebarCollapsed
                        ? 'w-3.5 lg:group-hover:w-5'
                        : 'w-5'
                  }`}
                />
                <span
                  className={`h-[2px] rounded-full bg-current transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    sidebarOpen
                      ? 'w-5 translate-x-1.5 opacity-0'
                      : sidebarCollapsed
                        ? 'w-5'
                        : 'w-3.5 group-hover:w-5'
                  }`}
                />
                <span
                  className={`h-[2px] origin-center rounded-full bg-current transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    sidebarOpen
                      ? 'w-5 -translate-y-[6px] -rotate-45'
                      : sidebarCollapsed
                        ? 'w-3.5 lg:group-hover:w-5'
                        : 'w-5'
                  }`}
                />
              </span>
            </button>
            <div className="hidden min-w-0 lg:block">
              <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg">{title}</h1>
              {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
            </div>
          </div>

          <div className="pointer-events-none absolute left-1/2 flex max-w-[calc(100%-12rem)] -translate-x-1/2 items-center gap-2 sm:gap-2.5 lg:hidden">
            <img
              src="/logo-pondok.png"
              alt="Logo Pondok Pesantren Ulul Albab"
              className="h-9 w-9 shrink-0 object-contain drop-shadow-sm sm:h-10 sm:w-10"
            />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[13px] font-bold tracking-tight text-white sm:text-sm">
                Pondok Pesantren
              </p>
              <p className="truncate text-[10px] font-medium text-emerald-200/80 sm:text-[11px]">
                Ulul Albab Makassar
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <span
              className={`hidden items-center rounded-full border px-3 py-1 text-xs font-semibold lg:inline-flex ${ROLE_BADGE_STYLES[user.role]}`}
            >
              {roleLabel}
            </span>
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              title="Edit Profil Saya"
              className="group flex shrink-0 cursor-pointer items-center gap-2.5 rounded-full border border-white/20 bg-white/10 p-1 transition hover:bg-white/20 lg:border-slate-200 lg:bg-slate-50 lg:py-1 lg:pr-3 lg:pl-1 lg:hover:border-pondok-400 lg:hover:bg-emerald-50/60"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-pondok-700 text-[11px] font-bold text-white ring-1 ring-white/25 lg:bg-pondok-800 lg:ring-0">
                {user.avatar_url && !avatarLoadError ? (
                  <img
                    src={user.avatar_url}
                    alt={user.name}
                    className="h-full w-full object-cover"
                    onError={() => setAvatarLoadError(true)}
                  />
                ) : (
                  initials || 'US'
                )}
              </div>
              <span className="hidden max-w-[160px] truncate text-xs font-semibold text-white group-hover:text-emerald-100 lg:inline lg:text-slate-700 lg:group-hover:text-pondok-900">
                {user.name}
              </span>
              <Pencil className="hidden h-3 w-3 text-emerald-200 transition group-hover:text-white lg:inline lg:text-slate-400 lg:group-hover:text-pondok-700" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              title="Keluar"
              aria-label="Keluar"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/10 text-emerald-100 transition hover:border-rose-300/40 hover:bg-rose-500/20 hover:text-white disabled:opacity-60 lg:border-slate-200 lg:bg-slate-50 lg:text-amber-700 lg:hover:border-rose-200 lg:hover:bg-rose-50 lg:hover:text-rose-600"
            >
              {loggingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Power className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        <main className="w-full flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mb-4 lg:hidden">
            <h1 className="text-base font-bold text-slate-900">{title}</h1>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          {children}
        </main>

        <footer className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 bg-white/70 px-4 py-3 text-[11px] text-slate-500 sm:px-6 lg:px-8">
          <span>© {currentYear} {APP_NAME}</span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/80 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-pondok-800">
            <span className="h-1.5 w-1.5 rounded-full bg-pondok-600" />
            <span>{APP_VERSION}</span>
          </span>
        </footer>
      </div>

      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  )
}
