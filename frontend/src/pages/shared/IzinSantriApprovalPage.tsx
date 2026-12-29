import { useCallback, useEffect, useState } from 'react'
import { Check, Loader2, Paperclip, X } from 'lucide-react'
import { EmptyState } from '../../components/ui/EmptyState'
import { Modal } from '../../components/ui/Modal'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useToast } from '../../hooks/useToast'
import { DashboardLayout } from '../../layouts/DashboardLayout'
import { extractApiErrorMessage, openOrDownloadProtectedFile } from '../../services/api'
import {
  approveSantriIzin,
  listSantriIzinApprovals,
  rejectSantriIzin,
  type IzinItem,
} from '../../services/izinService'

export function IzinSantriApprovalPage() {
  const toast = useToast()
  const [items, setItems] = useState<IzinItem[]>([])
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [actionTarget, setActionTarget] = useState<{ item: IzinItem; mode: 'approve' | 'reject' } | null>(null)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      setItems(await listSantriIzinApprovals({ status: statusFilter || undefined }))
    } catch (err) {
      toast.error('Gagal memuat izin santri', extractApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [statusFilter, toast])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const submitDecision = async () => {
    if (!actionTarget) return
    setSaving(true)
    try {
      if (actionTarget.mode === 'approve') {
        const res = await approveSantriIzin(actionTarget.item.id, note || undefined)
        toast.success('Disetujui', res.message)
      } else {
        const res = await rejectSantriIzin(actionTarget.item.id, note)
        toast.success('Ditolak', res.message)
      }
      setActionTarget(null)
      setNote('')
      void loadData()
    } catch (err) {
      toast.error('Gagal memproses', extractApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <DashboardLayout
      title="Persetujuan Izin Santri"
      subtitle="Setujui atau tolak pengajuan izin sakit dan izin pulang santri"
    >
      <div className="mb-5 grid grid-cols-4 gap-1.5 sm:flex sm:gap-2">
        {['', 'menunggu', 'disetujui', 'ditolak'].map((st) => (
          <button
            key={st || 'all'}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-xl border px-2 py-1.5 text-center text-[11px] font-semibold capitalize transition sm:px-3.5 sm:text-xs ${
              statusFilter === st ? 'border-pondok-800 bg-pondok-800 text-white' : 'border-slate-200 bg-white text-slate-600'
            }`}
          >
            {st || 'Semua'}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Memuat pengajuan...</div>
        ) : items.length === 0 ? (
          <EmptyState title="Tidak ada pengajuan izin santri" />
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((item) => (
              <div key={item.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-slate-900">{item.santri?.nama_lengkap}</p>
                    <StatusBadge status={item.jenis_izin} />
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="text-xs text-slate-500">
                    NIS {item.santri?.nis} · Kelas {item.santri?.kelas} · {item.tanggal_mulai} s/d {item.tanggal_selesai}
                  </p>
                  <p className="text-sm text-slate-700">{item.alasan}</p>
                  {item.lampiran_url && (
                    <button
                      type="button"
                      onClick={() => {
                        void openOrDownloadProtectedFile(item.lampiran_url!).catch((err) =>
                          toast.error('Gagal membuka bukti', extractApiErrorMessage(err)),
                        )
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-pondok-700 hover:underline"
                    >
                      <Paperclip className="h-3.5 w-3.5" /> Lihat Bukti
                    </button>
                  )}
                </div>

                {item.status === 'menunggu' && (
                  <div className="flex shrink-0 gap-2">
                    <button type="button" onClick={() => { setActionTarget({ item, mode: 'approve' }); setNote('') }} className="inline-flex items-center gap-1.5 rounded-xl bg-pondok-800 px-3.5 py-2 text-xs font-semibold text-white">
                      <Check className="h-3.5 w-3.5" /> Setujui
                    </button>
                    <button type="button" onClick={() => { setActionTarget({ item, mode: 'reject' }); setNote('') }} className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white">
                      <X className="h-3.5 w-3.5" /> Tolak
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={actionTarget !== null} title={actionTarget?.mode === 'approve' ? 'Setujui Izin Santri' : 'Tolak Izin Santri'} size="md" onClose={() => setActionTarget(null)}>
        <div className="space-y-4">
          <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Catatan keputusan..." className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setActionTarget(null)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">Batal</button>
            <button
              type="button"
              disabled={saving || (actionTarget?.mode === 'reject' && !note.trim())}
              onClick={() => void submitDecision()}
              className="inline-flex items-center gap-2 rounded-xl bg-pondok-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Konfirmasi</span>
            </button>
          </div>
        </div>
      </Modal>
    </DashboardLayout>
  )
}
