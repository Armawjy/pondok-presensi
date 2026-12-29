import { api } from './api'

export type ReportType = 'absensi-guru' | 'absensi-santri' | 'ibadah-dhuha' | 'ibadah-dzuhur' | 'pertemuan-kelas'

export interface ReportData {
  type: ReportType
  title: string
  period: string
  columns: string[]
  rows: string[][]
  summary: {
    total: number
    hadir: number
    terlambat?: number
    izin_sakit?: number
    alfa?: number
    tidak_hadir?: number
    persentase_hadir: number
  }
}

export interface ReportFilters {
  tanggal_mulai?: string
  tanggal_selesai?: string
  kelas_id?: string
  jenis_kelamin?: string
  status?: string
}

export async function fetchReportLookups() {
  const { data } = await api.get<{
    data: { kelas: Array<{ id: number; kode: string; nama: string; kelompok_gender: string }> }
  }>('/reports/lookups')
  return data.data
}

export async function fetchReport(type: ReportType, filters: ReportFilters) {
  const { data } = await api.get<{ data: ReportData }>(`/reports/${type}`, { params: filters })
  return data.data
}

export function buildReportExportUrl(
  type: ReportType,
  format: 'excel' | 'pdf',
  filters: ReportFilters,
): string {
  const base = import.meta.env.VITE_API_BASE_URL || '/api/v1'
  const query = new URLSearchParams()
  Object.entries(filters).forEach(([k, v]) => {
    if (v) query.set(k, v)
  })
  const qs = query.toString()
  return `${base}/reports/${type}/export/${format}${qs ? `?${qs}` : ''}`
}
