const STATUS_STYLES: Record<string, string> = {
  hadir: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  disetujui: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  aktif: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  selesai: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  berlangsung: 'bg-sky-50 text-sky-800 border-sky-200',
  belum: 'bg-slate-100 text-slate-600 border-slate-200',
  terlambat: 'bg-amber-50 text-amber-800 border-amber-200',
  menunggu: 'bg-amber-50 text-amber-800 border-amber-200',
  izin: 'bg-sky-50 text-sky-800 border-sky-200',
  izin_pulang: 'bg-sky-50 text-sky-800 border-sky-200',
  dinas_luar: 'bg-sky-50 text-sky-800 border-sky-200',
  cuti: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  sakit: 'bg-orange-50 text-orange-800 border-orange-200',
  alfa: 'bg-rose-50 text-rose-800 border-rose-200',
  tidak_hadir: 'bg-rose-50 text-rose-800 border-rose-200',
  ditolak: 'bg-rose-50 text-rose-800 border-rose-200',
  nonaktif: 'bg-slate-100 text-slate-700 border-slate-200',
  putra: 'bg-teal-50 text-teal-800 border-teal-200',
  putri: 'bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200',
}

const LABELS: Record<string, string> = {
  izin_pulang: 'Izin Pulang',
  dinas_luar: 'Dinas Luar',
  tidak_hadir: 'Tidak Hadir',
  belum: 'Belum Tercatat',
}

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const key = status.toLowerCase()
  const cls = STATUS_STYLES[key] || 'bg-slate-100 text-slate-700 border-slate-200'
  const text = label ?? LABELS[key] ?? (status.charAt(0).toUpperCase() + status.slice(1))

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cls}`}>
      {text}
    </span>
  )
}
