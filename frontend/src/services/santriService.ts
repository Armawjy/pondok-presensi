import { api } from './api'

export interface SantriJadwalResponse {
  kelas: { id: number; nama: string; kode: string } | null
  items: Array<{
    id: number
    hari: string
    hari_label: string
    jam_mulai: string
    jam_selesai: string
    mata_pelajaran: string
    kode_mapel: string
    guru: string
    tahun_ajaran: string
    semester: string
  }>
}

export interface SantriRiwayatResponse {
  bulan: string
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

export async function fetchSantriJadwal() {
  const { data } = await api.get<{ data: SantriJadwalResponse }>('/santri/jadwal')
  return data.data
}

export async function fetchSantriRiwayat(bulan: string) {
  const { data } = await api.get<{ data: SantriRiwayatResponse }>('/santri/riwayat-kehadiran', {
    params: { bulan },
  })
  return data.data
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
