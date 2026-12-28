import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { LoadingScreen } from '../ui/LoadingScreen'

export function GuestRoute() {
  const { user, isLoading, isAuthenticated } = useAuth()

  if (isLoading) {
    return <LoadingScreen message="Memeriksa sesi login..." />
  }

  if (isAuthenticated && user) {
    return <Navigate to={user.redirect_to} replace />
  }

  return <Outlet />
}
