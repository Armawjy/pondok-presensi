export interface ApiErrorResponse {
  message: string
  errors?: Record<string, string[]>
}

export interface ApiEnvelope<T> {
  message?: string
  data: T
}

export interface HealthResponse {
  status: 'ok' | 'error'
  app: string
  laravel_version: string
  database: 'connected' | 'disconnected'
  database_name?: string
  server_time: string
  timezone: string
}

export interface ModuleStatusItem {
  key: string
  label: string
  phase: string
  status: 'active' | 'pending'
  description: string
}

export interface RoleCountItem {
  role: string
  label: string
  total: number
  active: number
}

export interface AdminDashboardData {
  role: 'admin'
  summary: {
    total_users: number
    active_users: number
    inactive_users: number
    total_roles: number
    total_permissions: number
  }
  users_by_role: RoleCountItem[]
  system: {
    database_status: string
    database_name: string
    laravel_version: string
    php_version: string
    timezone: string
    server_time: string
    phase: string
  }
  modules: ModuleStatusItem[]
}

export interface RoleDashboardAccountData {
  role: 'kepsek' | 'guru' | 'santri'
  role_label: string
  access_mode: string
  account: {
    id: number
    name: string
    username: string | null
    email: string
    is_active: boolean
    last_login_at: string | null
  }
  permissions_count: number
  permissions: string[]
  system: {
    database_status: string
    timezone: string
    server_time: string
    phase: string
  }
  modules: ModuleStatusItem[]
}

export type RoleDashboardData = AdminDashboardData | RoleDashboardAccountData
