import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'
import { EmptyState } from '../../components/ui/EmptyState'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import { fetchSantriJadwal, type SantriJadwalResponse } from '../../services/santriService'
import { extractApiErrorMessage } from '../../services/api'

export function SantriJadwalPage() {
  const [data, setData] = useState<SantriJadwalResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchSantriJadwal()
      .then(setData)
      .catch((err) => setError(extractApiErrorMessage(err, 'Gagal memuat jadwal pelajaran.')))
      .finally(() => setLoading(false))
  }, [])

  return (
    <DashboardLayout
      title="Jadwal Pelajaran"
      subtitle={data?.kelas ? `Kelas ${data.kelas.nama} (${data.kelas.kode})` : 'Jadwal kelas Anda'}
    >
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat jadwal pelajaran...</div>
        ) : error ? (
          <div className="p-6 text-sm text-rose-700">{error}</div>
        ) : !data || data.items.length === 0 ? (
          <EmptyState title="Belum ada jadwal pelajaran untuk kelas Anda" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Hari</th>
                  <th className="px-4 py-3">Jam</th>
                  <th className="px-4 py-3">Mata Pelajaran</th>
                  <th className="px-5 py-3">Guru Pengajar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-semibold text-pondok-900">{item.hari_label}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-pondok-800">
                        <Clock className="h-3 w-3" />
                        {item.jam_mulai}–{item.jam_selesai}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {item.mata_pelajaran}
                      <span className="ml-2 text-xs text-slate-400">({item.kode_mapel})</span>
                    </td>
                    <td className="px-5 py-3 text-slate-600">{item.guru}</td>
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
