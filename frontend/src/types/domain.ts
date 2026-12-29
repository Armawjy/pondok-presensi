export interface PaginationMeta {
  current_page: number
  last_page: number
  per_page: number
  total: number
}

export interface PaginatedResponse<T> {
  data: T[]
  meta: PaginationMeta
}

export interface AdminDashboardDataV3 {
  role: 'admin'
  days: number
  reference_date: string
  summary: {
    total_users: number
    active_users: number
    inactive_users: number
    total_roles: number
    total_permissions: number
  }
  stats: {
    total_santri_putra: number
    total_santri_putri: number
    total_santri: number
    total_guru: number
    total_kelas: number
  }
  today: {
    hadir: number
    terlambat: number
    izin: number
    sakit: number
    alfa: number
    izin_pulang: number
    total_tercatat: number
  }
  ibadah_today: {
    dhuha: { hadir: number; tidak_hadir: number; total: number; persentase: number }
    dzuhur: { hadir: number; tidak_hadir: number; total: number; persentase: number }
  }
  chart: Array<{
    tanggal: string
    label: string
    hadir: number
    terlambat: number
    izin_sakit: number
    alfa: number
    dhuha_hadir: number
    dzuhur_hadir: number
  }>
  users_by_role: Array<{ role: string; label: string; total: number; active: number }>
  system: {
    database_status: string
    database_name: string
    laravel_version: string
    php_version: string
    timezone: string
    server_time: string
    phase: string
  }
}

export interface KepsekDashboardData {
  role: 'kepsek'
  gender: 'semua' | 'putra' | 'putri'
  days: number
  range: { start: string; end: string }
  persentase: {
    kehadiran_guru: number
    kehadiran_santri: number
    sholat_dhuha: number
    sholat_dzuhur: number
  }
  izin_guru_menunggu: number
  chart: Array<{
    tanggal: string
    label: string
    santri_pct: number
    guru_pct: number
    dhuha_pct: number
    dzuhur_pct: number
  }>
  lists: {
    guru_terlambat: Array<{
      guru_id: number
      nip: string
      nama: string
      jumlah_terlambat: number
      total_menit: number
    }>
    santri_sering_alfa: Array<{
      santri_id: number
      nis: string
      nama: string
      kelas: string
      jenis_kelamin: string
      total_alfa: number
    }>
    santri_sering_terlambat: Array<{
      santri_id: number
      nis: string
      nama: string
      kelas: string
      jenis_kelamin: string
      total_terlambat: number
      total_menit: number
    }>
    santri_tidak_ibadah: Array<{
      santri_id: number
      nis: string
      nama: string
      kelas: string
      jenis_kelamin: string
      total_tidak_hadir: number
      dhuha_absen: number
      dzuhur_absen: number
    }>
  }
  pertemuan?: {
    semester_label: string
    total_jadwal: number
    total_pertemuan: number
    rata_rata_progres: number
    rata_rata_kehadiran: number
    jadwal_list: Array<{
      jadwal_id: number
      hari_label: string
      jam: string
      mata_pelajaran: string
      kode_mapel: string
      kelas: string
      guru: string
      guru_no_hp: string | null
      terlaksana: number
      target_pertemuan: number
      progres_persen: number
      rata_kehadiran: number
    }>
    pertemuan_terbaru: Array<{
      id: number
      tanggal: string
      pertemuan_ke: number
      target_pertemuan: number
      mata_pelajaran: string
      kelas: string
      guru: string
      materi: string
      hadir: number
      terlambat: number
      izin_sakit: number
      alfa: number
      status: 'berlangsung' | 'selesai'
    }>
  }
  system: { server_time: string; timezone: string }
}

export interface GuruDashboardData {
  role: 'guru'
  linked: boolean
  profile: {
    id: number
    nip: string
    nama: string
    jenis_kelamin: string
    spesialisasi_mapel: string | null
    status_kepegawaian: string
    mata_pelajarans: string[]
  } | null
  hari_ini: string
  hari_ini_label: string
  tanggal: string
  kelas_binaan: Array<{
    id: number
    kode: string
    nama: string
    kelompok_gender: string
    is_wali: boolean
    santris_count: number
  }>
  jadwal_mengajar_hari_ini: Array<{
    id: number
    mata_pelajaran: string
    kelas: string
    hari: string
    jam_mulai: string
    jam_selesai: string
  }>
  jadwal_mingguan_count: number
  jadwal_ibadah_hari_ini: Array<{
    id: number
    nama_kegiatan: string
    jam_mulai: string
    jam_selesai: string
    keterangan: string | null
    kelas_wajib: string[]
  }>
  absensi_hari_ini: {
    status: string
    waktu_masuk: string | null
    waktu_pulang: string | null
    menit_terlambat: number
  } | null
  riwayat_absensi: Array<{
    id: number
    tanggal: string
    status: string
    waktu_masuk: string | null
    waktu_pulang: string | null
    menit_terlambat: number
    jarak_masuk_meter: number | null
  }>
  pengajuan_izin: Array<{
    id: number
    jenis_izin: string
    tanggal_mulai: string
    tanggal_selesai: string
    status: string
    alasan: string
    catatan_keputusan: string | null
  }>
  system: { server_time: string; timezone: string }
}

export interface SantriDashboardData {
  role: 'santri'
  linked: boolean
  profile: {
    id: number
    nis: string
    nama_lengkap: string
    jenis_kelamin: string
    kelas: string
    wali_kelas: string
    has_active_qr: boolean
  } | null
  tanggal: string
  bulan?: string
  absensi_hari_ini: {
    status: string
    waktu_datang: string | null
    waktu_pulang: string | null
    menit_terlambat: number
  } | null
  ringkasan_bulan_ini: {
    hadir: number
    terlambat: number
    sakit: number
    izin: number
    alfa: number
    izin_pulang: number
  }
  ibadah_hari_ini: {
    dhuha: { status: string; waktu_presensi: string | null } | null
    dzuhur: { status: string; waktu_presensi: string | null } | null
  }
  jadwal_ibadah_aktif: Array<{
    id: number
    nama_kegiatan: string
    hari: string[]
    jam_mulai: string
    jam_selesai: string
  }>
  system: { server_time: string; timezone: string }
}

export interface KelasItem {
  id: number
  kode: string
  nama: string
  tingkat: string | null
  kelompok_gender: 'putra' | 'putri'
  wali_kelas_id: number | null
  wali_kelas: { id: number; nip: string; nama: string } | null
  tahun_ajaran_id: number | null
  tahun_ajaran: { id: number; nama: string } | null
  is_active: boolean
  santris_count: number
}

export interface SantriItem {
  id: number
  nis: string
  nama_lengkap: string
  jenis_kelamin: 'putra' | 'putri'
  kelas_id: number | null
  kelas: { id: number; kode: string; nama: string; kelompok_gender: 'putra' | 'putri' } | null
  no_hp_wali: string | null
  foto_url: string | null
  status_aktif: boolean
  user: { id: number; email: string; username: string | null; is_active: boolean } | null
  qr_token: { preview: string; is_active: boolean; generated_at: string | null } | null
}

export interface GuruItem {
  id: number
  nip: string
  nama: string
  jenis_kelamin: 'putra' | 'putri'
  spesialisasi_mapel: string | null
  no_hp: string | null
  status_kepegawaian: 'tetap' | 'honorer' | 'kontrak' | 'pengabdian'
  foto_url: string | null
  is_active: boolean
  user: { id: number; email: string; username: string | null; is_active: boolean } | null
  mata_pelajarans: Array<{ id: number; kode: string; nama: string }>
  kelas_wali: string[]
}

export interface MataPelajaranItem {
  id: number
  kode: string
  nama: string
  deskripsi: string | null
  is_active: boolean
  gurus_count?: number
  jadwals_count?: number
}

export interface SemesterItem {
  id: number
  tahun_ajaran_id: number
  nama: 'ganjil' | 'genap'
  tanggal_mulai: string
  tanggal_selesai: string
  is_active: boolean
}

export interface TahunAjaranItem {
  id: number
  nama: string
  tanggal_mulai: string
  tanggal_selesai: string
  is_active: boolean
  semesters: SemesterItem[]
}

export interface JadwalItem {
  id: number
  mata_pelajaran_id: number
  mata_pelajaran: { id: number; kode: string; nama: string } | null
  guru_id: number
  guru: { id: number; nip: string; nama: string; no_hp?: string | null } | null
  kelas_id: number
  kelas: { id: number; kode: string; nama: string; kelompok_gender: string } | null
  tahun_ajaran_id: number
  tahun_ajaran: { id: number; nama: string } | null
  semester_id: number
  semester: { id: number; nama: string } | null
  hari: string
  hari_label: string
  jam_mulai: string
  jam_selesai: string
  is_active: boolean
}

export interface JadwalIbadahItem {
  id: number
  nama_kegiatan: 'Sholat Dhuha' | 'Sholat Dzuhur'
  hari: string[]
  jam_mulai: string
  jam_selesai: string
  status_aktif: boolean
  keterangan: string | null
  kelas: Array<{ id: number; kode: string; nama: string; kelompok_gender: string }>
  updated_by: string | null
  histories_count: number
  updated_at: string | null
}

export interface JadwalIbadahHistoryItem {
  id: number
  aksi: string
  changed_by: string
  old_values: Record<string, unknown> | null
  new_values: Record<string, unknown> | null
  catatan: string | null
  created_at: string
}

export interface PengaturanSistemItem {
  id: number
  nama_pondok: string
  alamat_pondok: string
  latitude: number
  longitude: number
  radius_meter: number
  jam_masuk: string
  jam_pulang: string
  batas_keterlambatan_menit: number
  hari_aktif: string[]
  updated_at: string | null
}

export interface ManagedUserItem {
  id: number
  name: string
  username: string | null
  email: string
  is_active: boolean
  role: 'admin' | 'kepsek' | 'guru' | 'santri'
  last_login_at: string | null
  guru: { id: number; nip: string; nama: string } | null
  santri: { id: number; nis: string; nama_lengkap: string } | null
}

export interface AdminLookups {
  kelas: Array<{ id: number; kode: string; nama: string; tingkat: string | null; kelompok_gender: 'putra' | 'putri' }>
  gurus: Array<{ id: number; nip: string; nama: string; jenis_kelamin: string }>
  mata_pelajarans: Array<{ id: number; kode: string; nama: string }>
  tahun_ajarans: Array<{
    id: number
    nama: string
    is_active: boolean
    semesters: Array<{ id: number; nama: string; is_active: boolean }>
  }>
  unlinked_gurus: Array<{ id: number; nip: string; nama: string }>
  unlinked_santris: Array<{ id: number; nis: string; nama_lengkap: string }>
}

export const HARI_OPTIONS = [
  { value: 'senin', label: 'Senin' },
  { value: 'selasa', label: 'Selasa' },
  { value: 'rabu', label: 'Rabu' },
  { value: 'kamis', label: 'Kamis' },
  { value: 'jumat', label: 'Jumat' },
  { value: 'sabtu', label: 'Sabtu' },
  { value: 'ahad', label: 'Ahad' },
] as const
