import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  FileBarChart2,
  FileText,
  GraduationCap,
  History,
  LayoutDashboard,
  Loader2,
  Menu,
  MoonStar,
  Pencil,
  Power,
  QrCode,
  ScanLine,
  School,
  Settings,
  UserCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react'
import { ProfileModal } from '../components/profile/ProfileModal'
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
    { label: 'Jadwal Ibadah', to: '/admin/jadwal-ibadah', icon: MoonStar },
    { label: 'Cetak Kartu QR', to: '/admin/kartu-qr', icon: QrCode },
    { label: 'Izin Santri', to: '/admin/izin-santri', icon: ClipboardCheck },
    { label: 'Laporan & Export', to: '/admin/laporan', icon: FileBarChart2 },
    { label: 'Manajemen User', to: '/admin/users', icon: UserCog },
    { label: 'Pengaturan Sistem', to: '/admin/pengaturan', icon: Settings },
  ],
  kepsek: [
    { label: 'Dashboard Eksekutif', to: '/kepsek/dashboard', icon: LayoutDashboard },
    { label: 'Persetujuan Izin Guru', to: '/kepsek/izin-guru', icon: ClipboardCheck },
    { label: 'Monitoring Laporan', to: '/kepsek/laporan', icon: FileBarChart2 },
  ],
  guru: [
    { label: 'Dashboard Guru', to: '/guru/dashboard', icon: LayoutDashboard },
    { label: 'Absen Saya (GPS)', to: '/guru/absensi', icon: UserCheck },
    { label: 'Scan QR Santri', to: '/guru/scan-santri', icon: ScanLine },
    { label: 'Presensi Ibadah', to: '/guru/presensi-ibadah', icon: MoonStar },
    { label: 'Izin Santri', to: '/guru/izin-santri', icon: ClipboardCheck },
    { label: 'Pengajuan Izin', to: '/guru/izin', icon: FileText },
  ],
  santri: [
    { label: 'Dashboard Santri', to: '/santri/dashboard', icon: LayoutDashboard },
    { label: 'Jadwal Pelajaran', to: '/santri/jadwal', icon: CalendarDays },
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

export function DashboardLayout({ title, subtitle, children }: DashboardLayoutProps) {
  const { user, logout } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [avatarLoadError, setAvatarLoadError] = useState(false)

  useEffect(() => {
    setAvatarLoadError(false)
  }, [user?.avatar_url])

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

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      {sidebarOpen && (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Tutup menu samping"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 shrink-0 flex-col bg-pondok-900 text-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/10 p-1 ring-1 ring-white/20">
              <img
                src="/logo-pondok.png"
                alt="Logo Pondok Pesantren Ulul Albab"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="leading-tight">
              <p className="text-sm font-bold tracking-tight text-white">Pondok Pesantren</p>
              <p className="text-[11px] font-medium text-emerald-200/80">Ulul Albab Makassar</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-emerald-100 hover:bg-white/10 lg:hidden"
            aria-label="Tutup navigasi"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="no-scrollbar overscroll-contain flex-1 overflow-y-auto px-3 py-5">
          <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-emerald-200/70 uppercase">
            Menu {roleLabel}
          </p>
          <ul className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                        isActive
                          ? 'bg-white text-pondok-900 shadow-sm'
                          : 'text-emerald-100 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Buka menu samping"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg">{title}</h1>
              <p className="hidden truncate text-xs text-slate-500 sm:block">{subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`hidden items-center rounded-full border px-3 py-1 text-xs font-semibold sm:inline-flex ${ROLE_BADGE_STYLES[user.role]}`}
            >
              {roleLabel}
            </span>
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              title="Edit Profil Saya"
              className="group flex cursor-pointer items-center gap-2.5 rounded-full border border-slate-200 bg-slate-50 py-1 pr-3 pl-1 transition hover:border-pondok-400 hover:bg-emerald-50/60"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-pondok-800 text-[11px] font-bold text-white">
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
              <span className="hidden max-w-[160px] truncate text-xs font-semibold text-slate-700 group-hover:text-pondok-900 md:inline">
                {user.name}
              </span>
              <Pencil className="hidden h-3 w-3 text-slate-400 transition group-hover:text-pondok-700 md:inline" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              title="Keluar"
              aria-label="Keluar"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-amber-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-60"
            >
              {loggingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Power className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  )
}
