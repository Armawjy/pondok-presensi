import { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import { extractApiErrorMessage } from '../../services/api'
import { fetchSantriQrCard, type SantriQrCardResponse } from '../../services/santriService'

export function SantriQrCardPage() {
  const [card, setCard] = useState<SantriQrCardResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchSantriQrCard()
      .then(setCard)
      .catch((err) => setError(extractApiErrorMessage(err, 'Gagal memuat kartu QR digital.')))
      .finally(() => setLoading(false))
  }, [])

  return (
    <DashboardLayout
      title="Kartu QR Digital"
      subtitle="Tunjukkan QR Code ini kepada guru/ustadz untuk presensi sekolah dan ibadah"
    >
      {loading ? (
        <div className="mx-auto max-w-sm rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Memuat kartu QR digital...
        </div>
      ) : error ? (
        <div className="mx-auto max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-sm text-rose-700">
          {error}
        </div>
      ) : card ? (
        <div className="mx-auto max-w-sm overflow-hidden rounded-3xl border-2 border-pondok-800 bg-white shadow-xl shadow-slate-900/10">
          <div className="pesantren-pattern flex items-center justify-center gap-3 px-6 py-5 text-white">
            <img
              src="/logo-pondok.png"
              alt="Logo Pondok"
              className="h-11 w-11 shrink-0 object-contain"
            />
            <div className="min-w-0 text-left">
              <p className="text-[11px] font-semibold tracking-wider text-emerald-200 uppercase">
                Kartu Presensi Digital
              </p>
              <h2 className="mt-0.5 text-sm leading-tight font-bold">{card.nama_pondok}</h2>
            </div>
          </div>

          <div className="flex flex-col items-center px-6 py-7">
            <div className="mb-4 flex items-center gap-3 self-stretch rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3">
              {card.foto_url ? (
                <img
                  src={card.foto_url}
                  alt={`Foto ${card.nama_lengkap}`}
                  className="h-14 w-12 shrink-0 rounded-xl object-cover ring-2 ring-white shadow-sm"
                />
              ) : (
                <div className="flex h-14 w-12 shrink-0 items-center justify-center rounded-xl bg-pondok-800 text-sm font-bold text-white shadow-sm">
                  {card.nama_lengkap
                    .split(' ')
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((part) => part[0]?.toUpperCase() ?? '')
                    .join('') || 'SN'}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-base font-bold text-pondok-950">{card.nama_lengkap}</h3>
                <p className="truncate font-mono text-xs font-semibold text-slate-600">NIS: {card.nis}</p>
                <p className="truncate text-xs text-slate-600">
                  Kelas: <span className="font-semibold text-slate-900">{card.kelas}</span>
                </p>
              </div>
            </div>

            <div className="rounded-2xl border-2 border-emerald-100 bg-white p-4 shadow-sm">
              <QRCodeSVG value={card.token} size={210} level="H" includeMargin />
            </div>

            <div className="mt-5 flex items-center justify-center gap-2">
              <StatusBadge status={card.jenis_kelamin} />
              <StatusBadge status={card.status_aktif ? 'aktif' : 'nonaktif'} />
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 border-t border-emerald-100 bg-emerald-50 px-4 py-3 text-xs font-medium text-pondok-900">
            <ShieldCheck className="h-4 w-4 text-pondok-700" />
            <span>Token QR acak &amp; terverifikasi server</span>
          </div>
        </div>
      ) : null}
    </DashboardLayout>
  )
}
