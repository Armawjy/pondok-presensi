export type RoleName = 'admin' | 'kepsek' | 'guru' | 'santri'

export interface User {
  id: number
  name: string
  username: string | null
  email: string
  avatar_url?: string | null
  has_avatar?: boolean
  is_active: boolean
  role: RoleName
  roles: RoleName[]
  permissions: string[]
  redirect_to: string
  last_login_at: string | null
}

export interface LoginPayload {
  login: string
  password: string
  remember?: boolean
}

export interface LoginResponse {
  message: string
  user: User
}

export const ROLE_LABELS: Record<RoleName, string> = {
  admin: 'Administrator',
  kepsek: 'Kepala Sekolah',
  guru: 'Guru / Ustadz',
  santri: 'Santri',
}

export const ROLE_DASHBOARD_PATHS: Record<RoleName, string> = {
  admin: '/admin/dashboard',
  kepsek: '/kepsek/dashboard',
  guru: '/guru/dashboard',
  santri: '/santri/dashboard',
}
