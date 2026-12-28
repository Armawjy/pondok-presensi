import { api } from './api'

export interface IzinItem {
  id: number
  jenis_izin: string
  tanggal_mulai: string
  tanggal_selesai: string
  alasan: string
  lampiran_url: string | null
  status: 'menunggu' | 'disetujui' | 'ditolak'
  diproses_oleh: string | null
  diproses_at: string | null
  catatan_keputusan: string | null
  created_at: string
  guru?: { id: number; nip: string; nama: string; no_hp?: string } | null
  santri?: { id: number; nis: string; nama_lengkap: string; kelas: string } | null
}

// Guru self
export async function listGuruIzin() {
  const { data } = await api.get<{ data: IzinItem[] }>('/guru/izin')
  return data.data
}

export async function submitGuruIzin(formData: FormData) {
  const { data } = await api.post<{ message: string }>('/guru/izin', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

// Kepsek approval (guru leave)
export async function listKepsekIzinGuru(params: Record<string, string | undefined> = {}) {
  const { data } = await api.get<{ data: IzinItem[] }>('/kepsek/izin-guru', { params })
  return data.data
}

export async function approveKepsekIzinGuru(id: number, catatan_keputusan?: string) {
  const { data } = await api.post<{ message: string }>(`/kepsek/izin-guru/${id}/approve`, {
    catatan_keputusan,
  })
  return data
}

export async function rejectKepsekIzinGuru(id: number, catatan_keputusan: string) {
  const { data } = await api.post<{ message: string }>(`/kepsek/izin-guru/${id}/reject`, {
    catatan_keputusan,
  })
  return data
}

// Santri self
export async function listSantriIzin() {
  const { data } = await api.get<{ data: IzinItem[] }>('/santri/izin')
  return data.data
}

export async function submitSantriIzin(formData: FormData) {
  const { data } = await api.post<{ message: string }>('/santri/izin', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

// Shared approval (santri leave - admin & guru)
export async function listSantriIzinApprovals(params: Record<string, string | undefined> = {}) {
  const { data } = await api.get<{ data: IzinItem[] }>('/izin-santri', { params })
  return data.data
}

export async function approveSantriIzin(id: number, catatan_keputusan?: string) {
  const { data } = await api.post<{ message: string }>(`/izin-santri/${id}/approve`, {
    catatan_keputusan,
  })
  return data
}

export async function rejectSantriIzin(id: number, catatan_keputusan: string) {
  const { data } = await api.post<{ message: string }>(`/izin-santri/${id}/reject`, {
    catatan_keputusan,
  })
  return data
}
