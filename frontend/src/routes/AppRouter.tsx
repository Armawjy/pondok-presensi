import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { GuestRoute } from '../components/auth/GuestRoute'
import { ProtectedRoute } from '../components/auth/ProtectedRoute'
import { LoadingScreen } from '../components/ui/LoadingScreen'
import { useAuth } from '../hooks/useAuth'
import { LoginPage } from '../pages/LoginPage'
import { UnauthorizedPage } from '../pages/UnauthorizedPage'

const AdminDashboardPage = lazy(() => import('../pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })))
const AkademikManagementPage = lazy(() => import('../pages/admin/AkademikManagementPage').then((m) => ({ default: m.AkademikManagementPage })))
const GuruManagementPage = lazy(() => import('../pages/admin/GuruManagementPage').then((m) => ({ default: m.GuruManagementPage })))
const JadwalIbadahPage = lazy(() => import('../pages/admin/JadwalIbadahPage').then((m) => ({ default: m.JadwalIbadahPage })))
const KelasManagementPage = lazy(() => import('../pages/admin/KelasManagementPage').then((m) => ({ default: m.KelasManagementPage })))
const PengaturanSistemPage = lazy(() => import('../pages/admin/PengaturanSistemPage').then((m) => ({ default: m.PengaturanSistemPage })))
const QrCardManagementPage = lazy(() => import('../pages/admin/QrCardManagementPage').then((m) => ({ default: m.QrCardManagementPage })))
const SantriManagementPage = lazy(() => import('../pages/admin/SantriManagementPage').then((m) => ({ default: m.SantriManagementPage })))
const UserManagementPage = lazy(() => import('../pages/admin/UserManagementPage').then((m) => ({ default: m.UserManagementPage })))

const GuruAbsensiPage = lazy(() => import('../pages/guru/GuruAbsensiPage').then((m) => ({ default: m.GuruAbsensiPage })))
const GuruDashboardPage = lazy(() => import('../pages/guru/GuruDashboardPage').then((m) => ({ default: m.GuruDashboardPage })))
const GuruIzinPage = lazy(() => import('../pages/guru/GuruIzinPage').then((m) => ({ default: m.GuruIzinPage })))
const GuruPertemuanPage = lazy(() => import('../pages/guru/GuruPertemuanPage').then((m) => ({ default: m.GuruPertemuanPage })))
const GuruPresensiIbadahPage = lazy(() => import('../pages/guru/GuruPresensiIbadahPage').then((m) => ({ default: m.GuruPresensiIbadahPage })))

const KepsekDashboardPage = lazy(() => import('../pages/kepsek/KepsekDashboardPage').then((m) => ({ default: m.KepsekDashboardPage })))
const KepsekIzinGuruPage = lazy(() => import('../pages/kepsek/KepsekIzinGuruPage').then((m) => ({ default: m.KepsekIzinGuruPage })))

const SantriDashboardPage = lazy(() => import('../pages/santri/SantriDashboardPage').then((m) => ({ default: m.SantriDashboardPage })))
const SantriIbadahPage = lazy(() => import('../pages/santri/SantriIbadahPage').then((m) => ({ default: m.SantriIbadahPage })))
const SantriIzinPage = lazy(() => import('../pages/santri/SantriIzinPage').then((m) => ({ default: m.SantriIzinPage })))
const SantriJadwalPage = lazy(() => import('../pages/santri/SantriJadwalPage').then((m) => ({ default: m.SantriJadwalPage })))
const SantriPertemuanPage = lazy(() => import('../pages/santri/SantriPertemuanPage').then((m) => ({ default: m.SantriPertemuanPage })))
const SantriQrCardPage = lazy(() => import('../pages/santri/SantriQrCardPage').then((m) => ({ default: m.SantriQrCardPage })))
const SantriRiwayatPage = lazy(() => import('../pages/santri/SantriRiwayatPage').then((m) => ({ default: m.SantriRiwayatPage })))

const IzinSantriApprovalPage = lazy(() => import('../pages/shared/IzinSantriApprovalPage').then((m) => ({ default: m.IzinSantriApprovalPage })))
const LaporanPage = lazy(() => import('../pages/shared/LaporanPage').then((m) => ({ default: m.LaporanPage })))
const PertemuanMonitoringPage = lazy(() => import('../pages/shared/PertemuanMonitoringPage').then((m) => ({ default: m.PertemuanMonitoringPage })))

function RootRedirect() {
  const { user, isLoading, isAuthenticated } = useAuth()

  if (isLoading) {
    return <LoadingScreen message="Memuat Sistem Informasi Presensi..." />
  }

  if (isAuthenticated && user) {
    return <Navigate to={user.redirect_to} replace />
  }

  return <Navigate to="/login" replace />
}

export function AppRouter() {
  return (
    <Suspense fallback={<LoadingScreen message="Memuat halaman..." />}>
      <Routes>
        <Route path="/" element={<RootRedirect />} />

        <Route element={<GuestRoute />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>

        <Route path="/unauthorized" element={<UnauthorizedPage />} />

        <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="/admin/santri" element={<SantriManagementPage />} />
          <Route path="/admin/guru" element={<GuruManagementPage />} />
          <Route path="/admin/kelas" element={<KelasManagementPage />} />
          <Route path="/admin/akademik" element={<AkademikManagementPage />} />
          <Route path="/admin/pertemuan" element={<PertemuanMonitoringPage />} />
          <Route path="/admin/jadwal-ibadah" element={<JadwalIbadahPage />} />
          <Route path="/admin/kartu-qr" element={<QrCardManagementPage />} />
          <Route path="/admin/izin-santri" element={<IzinSantriApprovalPage />} />
          <Route path="/admin/laporan" element={<LaporanPage />} />
          <Route path="/admin/users" element={<UserManagementPage />} />
          <Route path="/admin/pengaturan" element={<PengaturanSistemPage />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['kepsek']} />}>
          <Route path="/kepsek/dashboard" element={<KepsekDashboardPage />} />
          <Route path="/kepsek/pertemuan" element={<PertemuanMonitoringPage />} />
          <Route path="/kepsek/izin-guru" element={<KepsekIzinGuruPage />} />
          <Route path="/kepsek/laporan" element={<LaporanPage />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['guru']} />}>
          <Route path="/guru/dashboard" element={<GuruDashboardPage />} />
          <Route path="/guru/absensi" element={<GuruAbsensiPage />} />
          <Route path="/guru/scan-santri" element={<Navigate to="/guru/pertemuan" replace />} />
          <Route path="/guru/pertemuan" element={<GuruPertemuanPage />} />
          <Route path="/guru/presensi-ibadah" element={<GuruPresensiIbadahPage />} />
          <Route path="/guru/izin-santri" element={<IzinSantriApprovalPage />} />
          <Route path="/guru/izin" element={<GuruIzinPage />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['santri']} />}>
          <Route path="/santri/dashboard" element={<SantriDashboardPage />} />
          <Route path="/santri/jadwal" element={<SantriJadwalPage />} />
          <Route path="/santri/pertemuan" element={<SantriPertemuanPage />} />
          <Route path="/santri/riwayat-kehadiran" element={<SantriRiwayatPage />} />
          <Route path="/santri/ibadah" element={<SantriIbadahPage />} />
          <Route path="/santri/kartu-qr" element={<SantriQrCardPage />} />
          <Route path="/santri/izin" element={<SantriIzinPage />} />
        </Route>

        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </Suspense>
  )
}
