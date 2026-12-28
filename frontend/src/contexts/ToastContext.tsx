import { createContext, useCallback, useState, type ReactNode } from 'react'
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'

export type ToastType = 'success' | 'error' | 'info'

export interface ToastItem {
  id: number
  type: ToastType
  title: string
  message?: string
}

export interface ToastContextValue {
  showToast: (toast: Omit<ToastItem, 'id'>) => void
  success: (title: string, message?: string) => void
  error: (title: string, message?: string) => void
  info: (title: string, message?: string) => void
}

export const ToastContext = createContext<ToastContextValue | undefined>(undefined)

let toastIdCounter = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const showToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = ++toastIdCounter
      setToasts((prev) => [...prev, { ...toast, id }])
      window.setTimeout(() => {
        dismiss(id)
      }, 4500)
    },
    [dismiss],
  )

  const success = useCallback(
    (title: string, message?: string) => showToast({ type: 'success', title, message }),
    [showToast],
  )

  const error = useCallback(
    (title: string, message?: string) => showToast({ type: 'error', title, message }),
    [showToast],
  )

  const info = useCallback(
    (title: string, message?: string) => showToast({ type: 'info', title, message }),
    [showToast],
  )

  return (
    <ToastContext.Provider value={{ showToast, success, error, info }}>
      {children}
      <div
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2.5 sm:top-5 sm:right-5 sm:bottom-auto"
        aria-live="polite"
      >
        {toasts.map((item) => {
          const styles =
            item.type === 'success'
              ? 'border-emerald-200 bg-white text-emerald-900'
              : item.type === 'error'
                ? 'border-rose-200 bg-white text-rose-900'
                : 'border-sky-200 bg-white text-sky-900'

          const Icon =
            item.type === 'success'
              ? CheckCircle2
              : item.type === 'error'
                ? AlertCircle
                : Info

          const iconColor =
            item.type === 'success'
              ? 'text-emerald-600'
              : item.type === 'error'
                ? 'text-rose-600'
                : 'text-sky-600'

          return (
            <div
              key={item.id}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg shadow-slate-900/5 transition-all ${styles}`}
              role="status"
            >
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconColor}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{item.title}</p>
                {item.message && (
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{item.message}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                aria-label="Tutup notifikasi"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
