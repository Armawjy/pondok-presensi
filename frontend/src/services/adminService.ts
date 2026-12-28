import type {
  AdminLookups,
  GuruItem,
  JadwalIbadahHistoryItem,
  JadwalIbadahItem,
  JadwalItem,
  KelasItem,
  ManagedUserItem,
  MataPelajaranItem,
  PaginatedResponse,
  PengaturanSistemItem,
  SantriItem,
  TahunAjaranItem,
} from '../types/domain'
import { api } from './api'

export async function fetchAdminLookups(): Promise<AdminLookups> {
  const { data } = await api.get<{ data: AdminLookups }>('/admin/lookups')
  return data.data
}

// --- Santri ---
export async function listSantris(params: Record<string, string | number | undefined>) {
  const { data } = await api.get<PaginatedResponse<SantriItem>>('/admin/santris', { params })
  return data
}

export async function createSantri(payload: FormData | Record<string, unknown>) {
  const isFormData = payload instanceof FormData
  const { data } = await api.post<{ message: string; data: SantriItem }>('/admin/santris', payload, {
    headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
  })
  return data
}

export async function updateSantri(id: number, payload: FormData | Record<string, unknown>) {
  if (payload instanceof FormData) {
    payload.append('_method', 'PUT')
    const { data } = await api.post<{ message: string; data: SantriItem }>(
      `/admin/santris/${id}`,
      payload,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    )
    return data
  }
  const { data } = await api.put<{ message: string; data: SantriItem }>(`/admin/santris/${id}`, payload)
  return data
}

export async function deleteSantri(id: number) {
  const { data } = await api.delete<{ message: string }>(`/admin/santris/${id}`)
  return data
}

export async function regenerateSantriQr(id: number) {
  const { data } = await api.post<{ message: string }>(`/admin/santris/${id}/regenerate-qr`)
  return data
}

// --- Guru ---
export async function listGurus(params: Record<string, string | number | undefined>) {
  const { data } = await api.get<PaginatedResponse<GuruItem>>('/admin/gurus', { params })
  return data
}

export async function createGuru(payload: FormData | Record<string, unknown>) {
  const isFormData = payload instanceof FormData
  const { data } = await api.post<{ message: string; data: GuruItem }>('/admin/gurus', payload, {
    headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
  })
  return data
}

export async function updateGuru(id: number, payload: FormData | Record<string, unknown>) {
  if (payload instanceof FormData) {
    payload.append('_method', 'PUT')
    const { data } = await api.post<{ message: string; data: GuruItem }>(
      `/admin/gurus/${id}`,
      payload,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    )
    return data
  }
  const { data } = await api.put<{ message: string; data: GuruItem }>(`/admin/gurus/${id}`, payload)
  return data
}

export async function deleteGuru(id: number) {
  const { data } = await api.delete<{ message: string }>(`/admin/gurus/${id}`)
  return data
}

// --- Kelas ---
export async function listKelas(params: Record<string, string | number | undefined> = {}) {
  const { data } = await api.get<{ data: KelasItem[] }>('/admin/kelas', { params })
  return data.data
}

export async function createKelas(payload: Record<string, unknown>) {
  const { data } = await api.post<{ message: string; data: KelasItem }>('/admin/kelas', payload)
  return data
}

export async function updateKelas(id: number, payload: Record<string, unknown>) {
  const { data } = await api.put<{ message: string; data: KelasItem }>(`/admin/kelas/${id}`, payload)
  return data
}

export async function deleteKelas(id: number) {
  const { data } = await api.delete<{ message: string }>(`/admin/kelas/${id}`)
  return data
}

export async function assignSantrisToKelas(kelasId: number, santriIds: number[]) {
  const { data } = await api.post<{ message: string }>(`/admin/kelas/${kelasId}/assign-santris`, {
    santri_ids: santriIds,
  })
  return data
}

// --- Mata Pelajaran ---
export async function listMataPelajarans(params: Record<string, string | undefined> = {}) {
  const { data } = await api.get<{ data: MataPelajaranItem[] }>('/admin/mata-pelajarans', { params })
  return data.data
}

export async function createMataPelajaran(payload: Record<string, unknown>) {
  const { data } = await api.post<{ message: string; data: MataPelajaranItem }>(
    '/admin/mata-pelajarans',
    payload,
  )
  return data
}

export async function updateMataPelajaran(id: number, payload: Record<string, unknown>) {
  const { data } = await api.put<{ message: string; data: MataPelajaranItem }>(
    `/admin/mata-pelajarans/${id}`,
    payload,
  )
  return data
}

export async function deleteMataPelajaran(id: number) {
  const { data } = await api.delete<{ message: string }>(`/admin/mata-pelajarans/${id}`)
  return data
}

// --- Tahun Ajaran & Semester ---
export async function listTahunAjarans() {
  const { data } = await api.get<{ data: TahunAjaranItem[] }>('/admin/tahun-ajarans')
  return data.data
}

export async function createTahunAjaran(payload: Record<string, unknown>) {
  const { data } = await api.post<{ message: string; data: TahunAjaranItem }>(
    '/admin/tahun-ajarans',
    payload,
  )
  return data
}

export async function activateTahunAjaran(id: number) {
  const { data } = await api.post<{ message: string }>(`/admin/tahun-ajarans/${id}/activate`)
  return data
}

export async function activateSemester(id: number) {
  const { data } = await api.post<{ message: string }>(`/admin/semesters/${id}/activate`)
  return data
}

// --- Jadwal Pelajaran ---
export async function listJadwals(params: Record<string, string | number | undefined>) {
  const { data } = await api.get<PaginatedResponse<JadwalItem>>('/admin/jadwals', { params })
  return data
}

export async function createJadwal(payload: Record<string, unknown>) {
  const { data } = await api.post<{ message: string; data: JadwalItem }>('/admin/jadwals', payload)
  return data
}

export async function updateJadwal(id: number, payload: Record<string, unknown>) {
  const { data } = await api.put<{ message: string; data: JadwalItem }>(`/admin/jadwals/${id}`, payload)
  return data
}

export async function deleteJadwal(id: number) {
  const { data } = await api.delete<{ message: string }>(`/admin/jadwals/${id}`)
  return data
}

// --- Jadwal Ibadah ---
export async function listJadwalIbadah() {
  const { data } = await api.get<{ data: JadwalIbadahItem[] }>('/admin/jadwal-ibadah')
  return data.data
}

export async function createJadwalIbadah(payload: Record<string, unknown>) {
  const { data } = await api.post<{ message: string; data: JadwalIbadahItem }>(
    '/admin/jadwal-ibadah',
    payload,
  )
  return data
}

export async function updateJadwalIbadah(id: number, payload: Record<string, unknown>) {
  const { data } = await api.put<{ message: string; data: JadwalIbadahItem }>(
    `/admin/jadwal-ibadah/${id}`,
    payload,
  )
  return data
}

export async function toggleJadwalIbadah(id: number, catatan?: string) {
  const { data } = await api.patch<{ message: string; data: JadwalIbadahItem }>(
    `/admin/jadwal-ibadah/${id}/toggle`,
    { catatan },
  )
  return data
}

export async function fetchJadwalIbadahHistories(id: number) {
  const { data } = await api.get<{ data: JadwalIbadahHistoryItem[] }>(
    `/admin/jadwal-ibadah/${id}/histories`,
  )
  return data.data
}

export async function deleteJadwalIbadah(id: number) {
  const { data } = await api.delete<{ message: string }>(`/admin/jadwal-ibadah/${id}`)
  return data
}

// --- Pengaturan Sistem ---
export async function fetchPengaturanSistem() {
  const { data } = await api.get<{ data: PengaturanSistemItem | null }>('/admin/pengaturan')
  return data.data
}

export async function updatePengaturanSistem(payload: Record<string, unknown>) {
  const { data } = await api.put<{ message: string; data: PengaturanSistemItem }>(
    '/admin/pengaturan',
    payload,
  )
  return data
}

// --- User Management ---
export async function listUsers(params: Record<string, string | number | undefined>) {
  const { data } = await api.get<PaginatedResponse<ManagedUserItem>>('/admin/users', { params })
  return data
}

export async function createUser(payload: Record<string, unknown>) {
  const { data } = await api.post<{ message: string; data: ManagedUserItem }>('/admin/users', payload)
  return data
}

export async function updateUser(id: number, payload: Record<string, unknown>) {
  const { data } = await api.put<{ message: string; data: ManagedUserItem }>(
    `/admin/users/${id}`,
    payload,
  )
  return data
}

export async function toggleUserActive(id: number) {
  const { data } = await api.patch<{ message: string; data: ManagedUserItem }>(
    `/admin/users/${id}/toggle-active`,
  )
  return data
}

export async function resetUserPassword(
  id: number,
  payload: { password: string; password_confirmation: string },
) {
  const { data } = await api.post<{ message: string }>(`/admin/users/${id}/reset-password`, payload)
  return data
}

export async function deleteUser(id: number) {
  const { data } = await api.delete<{ message: string }>(`/admin/users/${id}`)
  return data
}

// --- QR Cards ---
export interface QrCardItem {
  id: number
  nis: string
  nama_lengkap: string
  jenis_kelamin: 'putra' | 'putri'
  kelas: string
  kelas_id: number | null
  foto_url: string | null
  token: string
  token_preview: string
  generated_at: string | null
}

export async function listQrCards(params: Record<string, string | number | undefined> = {}) {
  const { data } = await api.get<{ data: { nama_pondok: string; cards: QrCardItem[] } }>(
    '/admin/qr-cards',
    { params },
  )
  return data.data
}

export function getSingleQrCardPdfUrl(santriId: number): string {
  const base = import.meta.env.VITE_API_BASE_URL || '/api/v1'
  return `${base}/admin/qr-cards/${santriId}/pdf`
}

export function getBulkQrCardPdfUrl(params: { kelas_id?: string; jenis_kelamin?: string } = {}): string {
  const base = import.meta.env.VITE_API_BASE_URL || '/api/v1'
  const query = new URLSearchParams()
  if (params.kelas_id) query.set('kelas_id', params.kelas_id)
  if (params.jenis_kelamin) query.set('jenis_kelamin', params.jenis_kelamin)
  const qs = query.toString()
  return `${base}/admin/qr-cards/bulk/pdf${qs ? `?${qs}` : ''}`
}
