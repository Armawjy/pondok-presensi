import axios from 'axios'
import type { HealthResponse } from '../types/api'
import type {
  AdminDashboardDataV3,
  GuruDashboardData,
  KepsekDashboardData,
  SantriDashboardData,
} from '../types/domain'
import { api } from './api'

export async function fetchAdminDashboard(days: 7 | 30 = 7): Promise<AdminDashboardDataV3> {
  const { data } = await api.get<{ data: AdminDashboardDataV3 }>('/admin/dashboard', {
    params: { days },
  })
  return data.data
}

export async function fetchKepsekDashboard(
  gender: 'semua' | 'putra' | 'putri' = 'semua',
  days: 7 | 14 | 30 = 14,
): Promise<KepsekDashboardData> {
  const { data } = await api.get<{ data: KepsekDashboardData }>('/kepsek/dashboard', {
    params: { gender, days },
  })
  return data.data
}

export async function fetchGuruDashboard(): Promise<GuruDashboardData> {
  const { data } = await api.get<{ data: GuruDashboardData }>('/guru/dashboard')
  return data.data
}

export async function fetchSantriDashboard(): Promise<SantriDashboardData> {
  const { data } = await api.get<{ data: SantriDashboardData }>('/santri/dashboard')
  return data.data
}

export async function fetchHealthStatus(): Promise<HealthResponse> {
  const { data } = await axios.get<HealthResponse>('/api/health', {
    headers: { Accept: 'application/json' },
  })
  return data
}
