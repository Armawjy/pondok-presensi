import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  BookOpen,
  BookOpenCheck,
  CalendarClock,
  Clock,
  RefreshCw,
  School,
  UserCheck,
} from 'lucide-react'
import { EmptyState } from '../../components/ui/EmptyState'
import { StatCard } from '../../components/ui/StatCard'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import { extractApiErrorMessage } from '../../services/api'
import { fetchGuruDashboard } from '../../services/dashboardService'
import type { GuruDashboardData } from '../../types/domain'

export function GuruDashboardPage() {
  const [data, setData] = useState<GuruDashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetchGuruDashboard()
      setData(response)
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Gagal memuat dashboard guru.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  return (
    <DashboardLayout
      title="Dashboard Guru / Ustadz"
      subtitle="Jadwal mengajar hari ini, jadwal ibadah, kelas binaan, riwayat absensi, dan pengajuan izin"
    >
      <div className="mb-5 flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-500">
          {data ? `Hari ${data.hari_ini_label}, ${data.tanggal}` : 'Memuat jadwal...'}
        </p>
        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 sm:px-4 sm:py-2"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Segarkan</span>
        </button>
      </div>

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-white p-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 text-rose-600" />
            <p className="text-sm text-rose-800">{error}</p>
          </div>
        </div>
      ) : data ? (
        !data.linked ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
            Akun Anda belum terhubung ke data profil guru. Hubungi administrator untuk menghubungkan
            akun pada menu Manajemen User.
          </div>
        ) : (
          <div className="space-y-6">
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Status Absensi Hari Ini"
                value={data.absensi_hari_ini ? data.absensi_hari_ini.status.toUpperCase() : 'Belum'}
                subtext={
                  data.absensi_hari_ini?.waktu_masuk
                    ? `Masuk ${data.absensi_hari_ini.waktu_masuk} · Pulang ${data.absensi_hari_ini.waktu_pulang || '-'}`
                    : 'Fitur Absen GPS & Selfie aktif di Tahap 4'
                }
                icon={UserCheck}
                tone="emerald"
              />
              <StatCard
                label="Jadwal Mengajar Hari Ini"
                value={data.jadwal_mengajar_hari_ini.length}
                subtext={`${data.jadwal_mingguan_count} sesi per minggu`}
                icon={BookOpen}
                tone="teal"
              />
              <StatCard
                label="Jadwal Ibadah Hari Ini"
                value={data.jadwal_ibadah_hari_ini.length}
                subtext="Sholat Dhuha / Dzuhur aktif"
                icon={CalendarClock}
                tone="amber"
              />
              <StatCard
                label="Kelas Binaan"
                value={data.kelas_binaan.length}
                subtext={`NIP ${data.profile?.nip}`}
                icon={School}
                tone="sky"
              />
            </section>

            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Link
                to="/guru/absensi"
                className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 transition hover:bg-emerald-100"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pondok-800 text-white">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-pondok-950">Absen Saya</p>
                  <p className="text-[11px] text-pondok-900/75">GPS &amp; foto selfie</p>
                </div>
              </Link>
              <Link
                to="/guru/pertemuan"
                className="flex items-center gap-3 rounded-2xl border border-teal-200 bg-teal-50/70 p-4 transition hover:bg-teal-100"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
                  <BookOpenCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-teal-950">Pertemuan Kelas</p>
                  <p className="text-[11px] text-teal-900/75">Scan QR &amp; jurnal mapel</p>
                </div>
              </Link>
              <Link
                to="/guru/presensi-ibadah?kegiatan=dhuha"
                className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 transition hover:bg-amber-100"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white">
                  <CalendarClock className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-amber-950">Sholat Dhuha</p>
                  <p className="text-[11px] text-amber-900/75">Presensi ibadah</p>
                </div>
              </Link>
              <Link
                to="/guru/presensi-ibadah?kegiatan=dzuhur"
                className="flex items-center gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 p-4 transition hover:bg-sky-100"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-700 text-white">
                  <CalendarClock className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-sky-950">Sholat Dzuhur</p>
                  <p className="text-[11px] text-sky-900/75">Presensi ibadah</p>
                </div>
              </Link>
            </section>

            <section className="grid gap-6 lg:grid-cols-2">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-200 px-5 py-4">
                  <h3 className="text-sm font-bold text-slate-900">
                    Jadwal Mengajar Hari {data.hari_ini_label}
                  </h3>
                </div>
                {data.jadwal_mengajar_hari_ini.length === 0 ? (
                  <EmptyState title="Tidak ada jadwal mengajar hari ini" />
                ) : (
                  <div className="divide-y divide-slate-100">
                    {data.jadwal_mengajar_hari_ini.map((j) => (
                      <div key={j.id} className="flex items-center justify-between px-5 py-3.5">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{j.mata_pelajaran}</p>
                          <p className="text-xs text-slate-500">Kelas {j.kelas}</p>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-pondok-800">
                          <Clock className="h-3.5 w-3.5" />
                          {j.jam_mulai}–{j.jam_selesai}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-200 px-5 py-4">
                  <h3 className="text-sm font-bold text-slate-900">Jadwal Kegiatan Ibadah Hari Ini</h3>
                </div>
                {data.jadwal_ibadah_hari_ini.length === 0 ? (
                  <EmptyState title="Tidak ada jadwal ibadah hari ini" />
                ) : (
                  <div className="divide-y divide-slate-100">
                    {data.jadwal_ibadah_hari_ini.map((ji) => (
                      <div key={ji.id} className="px-5 py-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-900">{ji.nama_kegiatan}</p>
                          <span className="rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
                            {ji.jam_mulai}–{ji.jam_selesai}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">{ji.keterangan}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-200 px-5 py-4">
                  <h3 className="text-sm font-bold text-slate-900">Riwayat Absensi Pribadi (7 Terakhir)</h3>
                </div>
                {data.riwayat_absensi.length === 0 ? (
                  <EmptyState title="Belum ada riwayat absensi" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                        <tr>
                          <th className="px-5 py-2.5">Tanggal</th>
                          <th className="px-4 py-2.5">Masuk / Pulang</th>
                          <th className="px-5 py-2.5 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.riwayat_absensi.map((r) => (
                          <tr key={r.id}>
                            <td className="px-5 py-3 font-medium text-slate-900">{r.tanggal}</td>
                            <td className="px-4 py-3 text-xs text-slate-600">
                              {r.waktu_masuk || '-'} / {r.waktu_pulang || '-'}
                            </td>
                            <td className="px-5 py-3 text-right">
                              <StatusBadge status={r.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-200 px-5 py-4">
                  <h3 className="text-sm font-bold text-slate-900">Pengajuan Izin Terbaru</h3>
                </div>
                {data.pengajuan_izin.length === 0 ? (
                  <EmptyState title="Belum ada pengajuan izin" />
                ) : (
                  <div className="divide-y divide-slate-100">
                    {data.pengajuan_izin.map((izin) => (
                      <div key={izin.id} className="px-5 py-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-900 capitalize">
                            {izin.jenis_izin.replace('_', ' ')} ({izin.tanggal_mulai})
                          </p>
                          <StatusBadge status={izin.status} />
                        </div>
                        <p className="mt-1 text-xs text-slate-500">{izin.alasan}</p>
                        {izin.catatan_keputusan && (
                          <p className="mt-1 text-xs font-medium text-pondok-800">
                            Catatan: {izin.catatan_keputusan}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        )
      ) : null}
    </DashboardLayout>
  )
}
