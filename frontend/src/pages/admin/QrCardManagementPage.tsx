import { useCallback, useEffect, useMemo, useState } from 'react'
import { Printer, RefreshCw, Search } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { EmptyState } from '../../components/ui/EmptyState'
import { Pagination } from '../../components/ui/Pagination'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useToast } from '../../hooks/useToast'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import {
  fetchAdminLookups,
  getBulkQrCardPdfUrl,
  getSingleQrCardPdfUrl,
  listQrCards,
  regenerateSantriQr,
  type QrCardItem,
} from '../../services/adminService'
import { extractApiErrorMessage, openOrDownloadProtectedFile } from '../../services/api'
import type { AdminLookups } from '../../types/domain'

export function QrCardManagementPage() {
  const toast = useToast()
  const [namaPondok, setNamaPondok] = useState('')
  const [cards, setCards] = useState<QrCardItem[]>([])
  const [lookups, setLookups] = useState<AdminLookups | null>(null)
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [kelasFilter, setKelasFilter] = useState('')
  const [genderFilter, setGenderFilter] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(9)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await listQrCards({
        search: search || undefined,
        kelas_id: kelasFilter || undefined,
        jenis_kelamin: genderFilter || undefined,
      })
      setNamaPondok(res.nama_pondok)
      setCards(res.cards)
    } catch (err) {
      toast.error('Gagal memuat kartu QR', extractApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [search, kelasFilter, genderFilter, toast])

  useEffect(() => {
    void fetchAdminLookups().then(setLookups).catch(() => {})
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  useEffect(() => {
    setPage(1)
  }, [search, kelasFilter, genderFilter, perPage])

  const lastPage = Math.max(1, Math.ceil(cards.length / perPage))
  const safePage = Math.min(page, lastPage)
  const pagedCards = useMemo(
    () => cards.slice((safePage - 1) * perPage, safePage * perPage),
    [cards, safePage, perPage],
  )
  const paginationMeta = useMemo(
    () => ({
      current_page: safePage,
      last_page: lastPage,
      per_page: perPage,
      total: cards.length,
    }),
    [safePage, lastPage, perPage, cards.length],
  )

  const handleRegenerate = async (card: QrCardItem) => {
    try {
      await regenerateSantriQr(card.id)
      toast.success('Token QR Diregenerasi', `QR Code baru aktif untuk ${card.nama_lengkap}.`)
      void loadData()
    } catch (err) {
      toast.error('Gagal regenerasi', extractApiErrorMessage(err))
    }
  }

  const handleOpenPdf = async (url: string) => {
    try {
      await openOrDownloadProtectedFile(url)
    } catch (err) {
      toast.error('Gagal membuka PDF kartu QR', extractApiErrorMessage(err))
    }
  }

  return (
    <DashboardLayout
      title="Cetak Kartu QR Santri"
      subtitle="Lihat QR Code tiap santri, cetak satu kartu atau massal ke format PDF"
    >
      <div className="mb-5 grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4 lg:flex lg:items-center lg:gap-2.5">
        <div className="relative col-span-2 min-w-0 lg:col-span-1 lg:max-w-xs lg:flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari NIS atau nama santri..."
            className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-xs outline-none focus:border-pondok-600 sm:text-sm"
          />
        </div>
        <select
          value={genderFilter}
          onChange={(e) => setGenderFilter(e.target.value)}
          className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs outline-none focus:border-pondok-600 sm:px-3 sm:text-sm lg:w-auto"
        >
          <option value="">Semua Gender</option>
          <option value="putra">Putra</option>
          <option value="putri">Putri</option>
        </select>
        <select
          value={kelasFilter}
          onChange={(e) => setKelasFilter(e.target.value)}
          className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs outline-none focus:border-pondok-600 sm:px-3 sm:text-sm lg:w-auto"
        >
          <option value="">Semua Kelas</option>
          {lookups?.kelas.map((k) => (
            <option key={k.id} value={k.id}>{k.nama}</option>
          ))}
        </select>
        <select
          value={perPage}
          onChange={(e) => setPerPage(Number(e.target.value))}
          className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs outline-none focus:border-pondok-600 sm:px-3 sm:text-sm lg:w-auto"
        >
          {[9, 18, 36].map((n) => (
            <option key={n} value={n}>{n} / halaman</option>
          ))}
        </select>
        <button
          type="button"
          onClick={() =>
            void handleOpenPdf(
              getBulkQrCardPdfUrl({
                kelas_id: kelasFilter || undefined,
                jenis_kelamin: genderFilter || undefined,
              }),
            )
          }
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-pondok-800 px-3 py-2 text-xs font-semibold text-white hover:bg-pondok-900 sm:gap-2 sm:px-4 sm:text-sm lg:ml-auto lg:w-auto lg:shrink-0"
        >
          <Printer className="h-4 w-4 shrink-0" />
          <span>Cetak Massal PDF ({cards.length})</span>
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Memuat kartu QR santri...
        </div>
      ) : cards.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white">
          <EmptyState title="Tidak ada kartu QR ditemukan" />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {pagedCards.map((card) => (
            <div
              key={card.id}
              className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm"
            >
              <div className="flex items-center gap-3 bg-pondok-900 px-4 py-3 text-white">
                <img
                  src="/logo-pondok.png"
                  alt="Logo Pondok"
                  className="h-9 w-9 shrink-0 object-contain"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold">{namaPondok}</p>
                  <p className="text-[10px] tracking-wider text-emerald-200 uppercase">Kartu Presensi Santri</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-4">
                <div className="shrink-0 rounded-xl border border-slate-200 bg-white p-1.5">
                  <QRCodeSVG value={card.token} size={78} level="M" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="truncate text-sm font-bold text-pondok-950">{card.nama_lengkap}</p>
                  <p className="truncate font-mono text-[11px] text-slate-600">NIS: {card.nis}</p>
                  <p className="truncate text-xs text-slate-600">Kelas: <span className="font-semibold">{card.kelas}</span></p>
                  <StatusBadge status={card.jenis_kelamin} />
                </div>
                <div className="shrink-0">
                  {card.foto_url ? (
                    <img
                      src={card.foto_url}
                      alt={`Foto ${card.nama_lengkap}`}
                      className="h-20 w-16 rounded-xl object-cover ring-2 ring-emerald-100"
                    />
                  ) : (
                    <div className="flex h-20 w-16 items-center justify-center rounded-xl bg-emerald-50 text-base font-bold text-pondok-800 ring-2 ring-emerald-100">
                      {card.nama_lengkap
                        .split(' ')
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((part) => part[0]?.toUpperCase() ?? '')
                        .join('') || 'SN'}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => void handleRegenerate(card)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-pondok-800 hover:bg-emerald-100"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Regenerasi</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleOpenPdf(getSingleQrCardPdfUrl(card.id))}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-pondok-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-pondok-900"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Cetak PDF</span>
                </button>
              </div>
            </div>
            ))}
          </div>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <Pagination meta={paginationMeta} onPageChange={setPage} />
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}
