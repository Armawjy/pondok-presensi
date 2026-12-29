import { api } from './api'

export interface SemesterOption {
  id: number
  nama: string
  tahun_ajaran: string
  is_active: boolean
  label: string
}

export type PresensiPertemuanStatus = 'hadir' | 'terlambat' | 'sakit' | 'izin' | 'alfa'

export interface PertemuanStats {
  total_santri: number
  hadir: number
  terlambat: number
  sakit: number
  izin: number
  alfa: number
  belum: number
  persentase_hadir: number
}

export interface PertemuanRosterItem {
  santri_id: number
  nis: string
  nama_lengkap: string
  jenis_kelamin: 'putra' | 'putri'
  presensi: {
    id: number
    status: PresensiPertemuanStatus
    waktu_presensi: string | null
    metode_presensi: 'qr' | 'manual'
    keterangan: string | null
  } | null
}

export interface PertemuanDetail {
  id: number
  jadwal_id: number
  pertemuan_ke: number
  target_pertemuan: number
  tanggal: string
  hari_label: string
  jam_jadwal: string
  jam_mulai_aktual: string | null
  jam_selesai_aktual: string | null
  mata_pelajaran: string
  kode_mapel: string
  kelas: string
  guru: string
  semester: string
  tahun_ajaran: string
  materi: string
  catatan: string | null
  status: 'berlangsung' | 'selesai'
  batas_tepat_waktu_menit: number
  batas_alfa_menit: number
  started_at: string | null
  batas_tepat_waktu_at: string | null
  batas_alfa_at: string | null
  auto_alfa_applied: boolean
  server_now: string
  stats: PertemuanStats
  roster: PertemuanRosterItem[]
}

export interface GuruPertemuanJadwal {
  id: number
  mata_pelajaran: string
  kode_mapel: string
  kelas_id: number
  kelas: string
  jumlah_santri?: number
  hari: string
  hari_label: string
  jam_mulai: string
  jam_selesai: string
  semester: string
  tahun_ajaran: string
  target_pertemuan: number
  terlaksana_count: number
  progres_persen: number
  today_pertemuan_id: number | null
}

export interface GuruPertemuanSummaryItem {
  id: number
  jadwal_id: number
  pertemuan_ke: number
  target_pertemuan: number
  tanggal: string
  hari_label?: string
  jam_mulai_aktual: string | null
  jam_selesai_aktual: string | null
  mata_pelajaran: string
  kelas: string
  semester: string
  materi: string
  catatan?: string | null
  status: 'berlangsung' | 'selesai'
  rekap: {
    hadir: number
    terlambat: number
    sakit: number
    izin: number
    alfa: number
    total_tercatat: number
  }
}

export interface GuruPertemuanOverview {
  hari_ini: string
  hari_ini_label: string
  selected_semester_id: number | null
  other_semester_jadwal_count?: number
  semesters: SemesterOption[]
  jadwals: GuruPertemuanJadwal[]
  pertemuans: GuruPertemuanSummaryItem[]
}

export async function fetchGuruPertemuanOverview(params?: { semester_id?: number; jadwal_id?: number }) {
  const { data } = await api.get<{ data: GuruPertemuanOverview }>('/guru/pertemuan', { params })
  return data.data
}

export async function createGuruPertemuan(payload: {
  jadwal_id: number
  tanggal?: string
  materi: string
  catatan?: string
  batas_tepat_waktu_menit?: number
  batas_alfa_menit?: number
}) {
  const { data } = await api.post<{ message: string; data: PertemuanDetail }>('/guru/pertemuan', payload)
  return data
}

export async function fetchGuruPertemuanDetail(id: number) {
  const { data } = await api.get<{ data: PertemuanDetail }>(`/guru/pertemuan/${id}`)
  return data.data
}

export async function updateGuruPertemuan(
  id: number,
  payload: { materi?: string; catatan?: string | null; status?: 'berlangsung' | 'selesai' },
) {
  const { data } = await api.put<{ message: string; data: PertemuanDetail }>(`/guru/pertemuan/${id}`, payload)
  return data
}

export async function scanPertemuanQr(id: number, token: string) {
  const { data } = await api.post<{
    message: string
    data: {
      santri: { id: number; nis: string; nama_lengkap: string; kelas: string }
      status: PresensiPertemuanStatus
      waktu_presensi: string
      keterangan: string | null
    }
  }>(`/guru/pertemuan/${id}/scan`, { token })
  return data
}

export async function manualPertemuanInput(
  id: number,
  payload: { santri_id: number; status: PresensiPertemuanStatus; keterangan?: string },
) {
  const { data } = await api.post<{ message: string }>(`/guru/pertemuan/${id}/manual`, payload)
  return data
}

export async function hadirSemuaPertemuan(id: number) {
  const { data } = await api.post<{ message: string; data: PertemuanDetail }>(
    `/guru/pertemuan/${id}/hadir-semua`,
  )
  return data
}

export async function tandaiAlfaPertemuan(id: number) {
  const { data } = await api.post<{ message: string; data: PertemuanDetail }>(
    `/guru/pertemuan/${id}/tandai-alfa`,
  )
  return data
}

export interface SantriPertemuanTimelineItem {
  id: number
  pertemuan_ke: number
  tanggal: string
  hari_label: string
  tanggal_indo: string
  materi: string
  catatan: string | null
  status_pertemuan: 'berlangsung' | 'selesai'
  status_kehadiran: PresensiPertemuanStatus | 'belum'
  waktu_presensi: string | null
  metode_presensi: 'qr' | 'manual' | null
  keterangan: string | null
}

export interface SantriPertemuanResponse {
  semesters: SemesterOption[]
  selected_semester_id: number | null
  kelas: { id: number; kode: string; nama: string } | null
  santri: { nis: string; nama_lengkap: string } | null
  rekap_mapel: Array<{
    jadwal_id: number
    mata_pelajaran: string
    kode_mapel: string
    guru: string
    hari_label: string
    jam: string
    terlaksana: number
    target_pertemuan: number
    hadir: number
    terlambat: number
    sakit: number
    izin: number
    alfa: number
    persentase_hadir: number
    pertemuans: SantriPertemuanTimelineItem[]
  }>
  riwayat: Array<{
    id: number
    tanggal: string
    pertemuan_ke: number
    mata_pelajaran: string
    guru: string
    materi: string
    status: PresensiPertemuanStatus | 'belum'
    waktu_presensi: string | null
    keterangan: string | null
  }>
}

export async function fetchSantriPertemuan(semester_id?: number) {
  const { data } = await api.get<{ data: SantriPertemuanResponse }>('/santri/pertemuan', {
    params: semester_id ? { semester_id } : undefined,
  })
  return data.data
}

export interface PertemuanMonitoringResponse {
  selected_semester_id: number | null
  lookups: {
    semesters: SemesterOption[]
    kelas: Array<{ id: number; nama: string }>
    gurus: Array<{ id: number; nama: string }>
  }
  summary: {
    total_jadwal: number
    total_pertemuan: number
    rata_rata_progres: number
    rata_rata_kehadiran: number
  }
  rekap_jadwal: Array<{
    jadwal_id: number
    mata_pelajaran: string
    kode_mapel: string
    guru: string
    guru_nip?: string | null
    guru_no_hp?: string | null
    kelas: string
    hari_label: string
    jam: string
    terlaksana: number
    target_pertemuan: number
    progres_persen: number
    rata_kehadiran: number
  }>
  riwayat_pertemuan: Array<{
    id: number
    tanggal: string
    pertemuan_ke: number
    target_pertemuan: number
    mata_pelajaran: string
    guru: string
    kelas: string
    semester: string
    materi: string
    status: 'berlangsung' | 'selesai'
    jam_mulai_aktual: string | null
    jam_selesai_aktual: string | null
    rekap: {
      hadir: number
      terlambat: number
      sakit: number
      izin: number
      alfa: number
      total_tercatat: number
    }
  }>
}

export async function fetchPertemuanMonitoring(params?: {
  semester_id?: number
  kelas_id?: number
  guru_id?: number
  search?: string
}) {
  const { data } = await api.get<{ data: PertemuanMonitoringResponse }>('/pertemuan-monitoring', {
    params,
  })
  return data.data
}

export async function fetchPertemuanMonitoringDetail(id: number) {
  const { data } = await api.get<{ data: PertemuanDetail }>(`/pertemuan-monitoring/${id}`)
  return data.data
}

export async function updateJadwalTargetPertemuan(jadwalId: number, target_pertemuan: number) {
  const { data } = await api.patch<{
    message: string
    data: { jadwal_id: number; target_pertemuan: number }
  }>(`/admin/pertemuan/jadwal/${jadwalId}/target`, { target_pertemuan })
  return data
}

export async function deleteAdminPertemuan(id: number) {
  const { data } = await api.delete<{ message: string }>(`/admin/pertemuan/${id}`)
  return data
}
