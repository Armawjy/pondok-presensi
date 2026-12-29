import { useEffect, useState } from 'react'
import { EmptyState } from '../../components/ui/EmptyState'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import { extractApiErrorMessage } from '../../services/api'
import { fetchSantriIbadah, type SantriIbadahResponse } from '../../services/santriService'

export function SantriIbadahPage() {
  const [bulan, setBulan] = useState(() => new Date().toISOString().slice(0, 7))
  const [data, setData] = useState<SantriIbadahResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    setError(null)
    fetchSantriIbadah(bulan)
      .then(setData)
      .catch((err) => setError(extractApiErrorMessage(err, 'Gagal memuat data kegiatan ibadah.')))
      .finally(() => setLoading(false))
  }, [bulan])

  return (
    <DashboardLayout
      title="Jadwal & Riwayat Kegiatan Ibadah"
      subtitle="Presensi Sholat Dhuha dan Sholat Dzuhur terpisah dari absensi sekolah"
    >
      <div className="mb-5 flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <label className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 sm:justify-start sm:text-sm">
          <span>Pilih Bulan:</span>
          <input
            type="month"
            value={bulan}
            onChange={(e) => setBulan(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-pondok-600 sm:px-3 sm:text-sm"
          />
        </label>
        {data && (
          <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold sm:gap-2 sm:text-xs">
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-800 sm:px-3">
              Dhuha Hadir: {data.summary.dhuha_hadir} / {data.summary.dhuha_hadir + data.summary.dhuha_tidak_hadir}
            </span>
            <span className="rounded-full bg-teal-50 px-2.5 py-1 text-teal-800 sm:px-3">
              Dzuhur Hadir: {data.summary.dzuhur_hadir} / {data.summary.dzuhur_hadir + data.summary.dzuhur_tidak_hadir}
            </span>
          </div>
        )}
      </div>

      {data && data.jadwal.length > 0 && (
        <div className="mb-6 grid gap-4 md:grid-cols-2">
          {data.jadwal.map((j) => (
            <div key={j.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">{j.nama_kegiatan}</h3>
                <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-pondok-800">
                  {j.jam_mulai}–{j.jam_selesai}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">{j.keterangan || '-'}</p>
              <p className="mt-2 text-xs font-medium text-slate-600 capitalize">
                Hari: {j.hari.join(', ')}
              </p>
            </div>
          ))}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat riwayat ibadah...</div>
        ) : error ? (
          <div className="p-6 text-sm text-rose-700">{error}</div>
        ) : !data || data.items.length === 0 ? (
          <EmptyState title="Belum ada riwayat presensi ibadah bulan ini" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-4 py-3">Kegiatan</th>
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Metode</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-medium text-slate-900">{item.tanggal}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{item.jenis_kegiatan}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{item.waktu_presensi || '-'}</td>
                    <td className="px-4 py-3 text-xs uppercase text-slate-500">{item.metode_presensi}</td>
                    <td className="px-4 py-3"><StatusBadge status={item.status} /></td>
                    <td className="px-5 py-3 text-xs text-slate-500">{item.keterangan || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
