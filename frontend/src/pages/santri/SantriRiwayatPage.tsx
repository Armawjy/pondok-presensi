import { useEffect, useState } from 'react'
import { EmptyState } from '../../components/ui/EmptyState'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import { extractApiErrorMessage } from '../../services/api'
import { fetchSantriRiwayat, type SantriRiwayatResponse } from '../../services/santriService'

export function SantriRiwayatPage() {
  const [bulan, setBulan] = useState(() => new Date().toISOString().slice(0, 7))
  const [data, setData] = useState<SantriRiwayatResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    setError(null)
    fetchSantriRiwayat(bulan)
      .then(setData)
      .catch((err) => setError(extractApiErrorMessage(err, 'Gagal memuat riwayat kehadiran.')))
      .finally(() => setLoading(false))
  }, [bulan])

  return (
    <DashboardLayout
      title="Riwayat Kehadiran"
      subtitle="Rekap absensi datang dan pulang sekolah per bulan"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <span>Pilih Bulan:</span>
          <input
            type="month"
            value={bulan}
            onChange={(e) => setBulan(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-pondok-600"
          />
        </label>
        {data && (
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-800">Hadir: {data.summary.hadir}</span>
            <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-800">Terlambat: {data.summary.terlambat}</span>
            <span className="rounded-full bg-orange-50 px-3 py-1 text-orange-800">Sakit: {data.summary.sakit}</span>
            <span className="rounded-full bg-sky-50 px-3 py-1 text-sky-800">Izin: {data.summary.izin}</span>
            <span className="rounded-full bg-rose-50 px-3 py-1 text-rose-800">Alfa: {data.summary.alfa}</span>
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat riwayat kehadiran...</div>
        ) : error ? (
          <div className="p-6 text-sm text-rose-700">{error}</div>
        ) : !data || data.items.length === 0 ? (
          <EmptyState title="Belum ada catatan kehadiran pada bulan ini" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-4 py-3">Hari</th>
                  <th className="px-4 py-3">Jam Datang</th>
                  <th className="px-4 py-3">Jam Pulang</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-medium text-slate-900">{item.tanggal}</td>
                    <td className="px-4 py-3 text-slate-600">{item.hari}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{item.waktu_datang || '-'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{item.waktu_pulang || '-'}</td>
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
