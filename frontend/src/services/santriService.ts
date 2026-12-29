import { api } from './api'

export interface SantriJadwalResponse {
  kelas: { id: number; nama: string; kode: string } | null
  semesters: Array<{
    id: number
    nama: string
    tahun_ajaran: string
    is_active: boolean
    label: string
  }>
  selected_semester_id: number | null
  items: Array<{
    id: number
    hari: string
    hari_label: string
    jam_mulai: string
    jam_selesai: string
    mata_pelajaran: string
    kode_mapel: string
    kelas: string
    guru_id: number | null
    guru: string
    guru_nip: string | null
    guru_no_hp: string | null
    guru_foto_url: string | null
    target_pertemuan: number
    tahun_ajaran: string
    semester: string
  }>
}

export interface SantriSemesterSummaryItem {
  semester_id: number
  semester_label: string
  is_active: boolean
  status_santri: 'AKTIF' | 'NONAKTIF'
  kelas: {
    total_pertemuan: number
    hadir: number
    terlambat: number
    sakit: number
    izin: number
    alfa: number
    persentase: number
  }
  ibadah: {
    dhuha_hadir: number
    dhuha_total: number
    dzuhur_hadir: number
    dzuhur_total: number
    persentase: number
  }
}

export interface SantriRiwayatResponse {
  bulan: string
  santri?: {
    nis: string
    nama_lengkap: string
    kelas: string
    status_aktif: boolean
  } | null
  semester_summary?: SantriSemesterSummaryItem[]
  summary: {
    hadir: number
    terlambat: number
    sakit: number
    izin: number
    alfa: number
    izin_pulang: number
  }
  items: Array<{
    id: number
    tanggal: string
    hari: string
    status: string
    waktu_datang: string | null
    waktu_pulang: string | null
    menit_terlambat: number
    keterangan: string | null
  }>
}

export interface SantriIbadahResponse {
  bulan: string
  jadwal: Array<{
    id: number
    nama_kegiatan: string
    hari: string[]
    jam_mulai: string
    jam_selesai: string
    keterangan: string | null
  }>
  summary: {
    dhuha_hadir: number
    dhuha_tidak_hadir: number
    dzuhur_hadir: number
    dzuhur_tidak_hadir: number
  }
  items: Array<{
    id: number
    tanggal: string
    hari: string
    jenis_kegiatan: string
    status: string
    waktu_presensi: string | null
    metode_presensi: string
    keterangan: string | null
  }>
}

export async function fetchSantriJadwal(semesterId?: number) {
  const { data } = await api.get<{ data: SantriJadwalResponse }>('/santri/jadwal', {
    params: semesterId ? { semester_id: semesterId } : undefined,
  })
  return data.data
}

export async function fetchSantriRiwayat(bulan: string) {
  const { data } = await api.get<{ data: SantriRiwayatResponse }>('/santri/riwayat-kehadiran', {
    params: { bulan },
  })
  return data.data
}

export function getSantriRiwayatPdfUrl(): string {
  const base = import.meta.env.VITE_API_BASE_URL || '/api/v1'
  return `${base}/santri/riwayat-kehadiran/pdf`
}

export async function fetchSantriIbadah(bulan: string) {
  const { data } = await api.get<{ data: SantriIbadahResponse }>('/santri/ibadah', {
    params: { bulan },
  })
  return data.data
}

export interface SantriQrCardResponse {
  nama_pondok: string
  nis: string
  nama_lengkap: string
  jenis_kelamin: string
  kelas: string
  foto_url: string | null
  token: string
  generated_at: string | null
  status_aktif: boolean
}

export async function fetchSantriQrCard() {
  const { data } = await api.get<{ data: SantriQrCardResponse }>('/santri/qr-card')
  return data.data
}
