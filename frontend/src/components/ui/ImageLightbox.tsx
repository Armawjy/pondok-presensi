import { useEffect } from 'react'
import { X } from 'lucide-react'

interface ImageLightboxProps {
  open: boolean
  src: string | null
  alt: string
  caption?: string
  onClose: () => void
}

export function ImageLightbox({ open, src, alt, caption, onClose }: ImageLightboxProps) {
  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', handleKey, true)
    return () => window.removeEventListener('keydown', handleKey, true)
  }, [open, onClose])

  if (!open || !src) return null

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={caption || alt}
      onClick={onClose}
    >
      <div
        className="absolute inset-x-0 top-0 flex items-center justify-between px-5 py-4 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="truncate text-sm font-semibold text-white/95">{caption || alt}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pratinjau foto"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/25"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <img
        src={src}
        alt={alt}
        className="max-h-[82vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  )
}
