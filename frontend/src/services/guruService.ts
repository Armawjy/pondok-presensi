import { api } from './api'

export interface GuruAbsensiRecord {
  id: number
  tanggal: string
  status: string
  waktu_masuk: string | null
  waktu_pulang: string | null
  menit_terlambat: number
  jarak_masuk_meter: number | null
  jarak_pulang_meter: number | null
  foto_masuk_url: string | null
  foto_pulang_url: string | null
  keterangan: string | null
}

export interface GuruAbsensiTodayResponse {
  tanggal: string
  server_time: string
  pengaturan: {
    nama_pondok: string
    latitude: number
    longitude: number
    radius_meter: number
    jam_masuk: string
    jam_pulang: string
    batas_keterlambatan_menit: number
  } | null
  today: GuruAbsensiRecord | null
  history: GuruAbsensiRecord[]
}

export interface KelasRosterResponse {
  tanggal: string
  kelas_list: Array<{ id: number; kode: string; nama: string; kelompok_gender: string }>
  selected_kelas_id: number | null
  roster: Array<{
    santri_id: number
    nis: string
    nama_lengkap: string
    jenis_kelamin: string
    absensi: {
      id: number
      status: string
      waktu_datang: string | null
      waktu_pulang: string | null
      menit_terlambat: number
      metode_datang: string | null
      keterangan: string | null
    } | null
  }>
}

export interface ScanQrResponse {
  message: string
  data: {
    mode: 'datang' | 'pulang'
    santri: {
      id: number
      nis: string
      nama_lengkap: string
      kelas: string
    }
    status: string
    waktu: string
    menit_terlambat: number
  }
}

export async function fetchGuruAbsensiToday() {
  const { data } = await api.get<{ data: GuruAbsensiTodayResponse }>('/guru/absensi/today')
  return data.data
}

export async function submitGuruCheckIn(formData: FormData) {
  const { data } = await api.post<{ message: string; data: GuruAbsensiRecord }>(
    '/guru/absensi/check-in',
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } },
  )
  return data
}

export async function submitGuruCheckOut(formData: FormData) {
  const { data } = await api.post<{ message: string; data: GuruAbsensiRecord }>(
    '/guru/absensi/check-out',
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } },
  )
  return data
}

export async function fetchGuruKelasRoster(params: { kelas_id?: number; tanggal?: string } = {}) {
  const { data } = await api.get<{ data: KelasRosterResponse }>('/guru/santri-absensi/kelas', { params })
  return data.data
}

export async function submitSantriScanQr(payload: { token: string; mode: 'datang' | 'pulang' }) {
  const { data } = await api.post<ScanQrResponse>('/guru/santri-absensi/scan', payload)
  return data
}

export async function submitSantriManualAbsensi(payload: {
  santri_id: number
  tanggal?: string
  status: 'sakit' | 'izin' | 'alfa' | 'izin_pulang'
  keterangan?: string
}) {
  const { data } = await api.post<{ message: string }>('/guru/santri-absensi/manual', payload)
  return data
}

export async function markRemainingSantriAlfa(payload: {
  kelas_id: number
  tanggal?: string
}) {
  const { data } = await api.post<{ message: string; data: { marked_count: number } }>(
    '/guru/santri-absensi/mark-remaining-alfa',
    payload,
  )
  return data
}
