import { api } from './api'

export interface PresensiIbadahPageData {
  tanggal: string
  jadwals: Array<{
    id: number
    nama_kegiatan: string
    jam_mulai: string
    jam_selesai: string
    hari: string[]
  }>
  selected_jadwal_id: number | null
  kelas_list: Array<{ id: number; kode: string; nama: string; kelompok_gender: string }>
  selected_kelas_id: number | null
  stats: {
    total_santri: number
    sudah_hadir: number
    tidak_hadir: number
    belum_dipresensi: number
    persentase_hadir: number
  }
  roster: Array<{
    santri_id: number
    nis: string
    nama_lengkap: string
    jenis_kelamin: string
    presensi: {
      id: number
      status: 'hadir' | 'tidak_hadir'
      waktu_presensi: string | null
      metode_presensi: string
      keterangan: string | null
    } | null
  }>
}

export async function fetchGuruPresensiIbadah(params: {
  jadwal_ibadah_id?: number
  kelas_id?: number
  tanggal?: string
} = {}) {
  const { data } = await api.get<{ data: PresensiIbadahPageData }>('/guru/presensi-ibadah', { params })
  return data.data
}

export async function scanIbadahQr(payload: {
  token: string
  jadwal_ibadah_id: number
  tanggal?: string
}) {
  const { data } = await api.post<{
    message: string
    data: {
      id: number
      santri: { id: number; nis: string; nama_lengkap: string; kelas: string }
      jenis_kegiatan: string
      status: string
      waktu_presensi: string
      is_terlambat?: boolean
      menit_terlambat?: number
      keterangan?: string | null
    }
  }>('/guru/presensi-ibadah/scan', payload)
  return data
}

export async function manualIbadahInput(payload: {
  santri_id: number
  jadwal_ibadah_id: number
  tanggal?: string
  status: 'hadir' | 'tidak_hadir'
  keterangan?: string
}) {
  const { data } = await api.post<{ message: string }>('/guru/presensi-ibadah/manual', payload)
  return data
}

export async function markRemainingIbadahAbsent(payload: {
  jadwal_ibadah_id: number
  kelas_id: number
  tanggal?: string
}) {
  const { data } = await api.post<{ message: string; data: { marked_count: number } }>(
    '/guru/presensi-ibadah/mark-remaining-absent',
    payload,
  )
  return data
}
