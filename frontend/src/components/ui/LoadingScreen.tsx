import { Loader2 } from 'lucide-react'

export function LoadingScreen({ message = 'Memuat data...' }: { message?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-emerald-100 bg-white px-8 py-7 shadow-sm">
        <Loader2 className="h-8 w-8 animate-spin text-pondok-700" />
        <p className="text-sm font-medium text-slate-600">{message}</p>
      </div>
    </div>
  )
}
