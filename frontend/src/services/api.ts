import axios, { type AxiosError } from 'axios'
import type { ApiErrorResponse } from '../types/api'

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || '/api/v1'
const csrfCookieUrl = import.meta.env.VITE_SANCTUM_CSRF_URL || '/sanctum/csrf-cookie'

export const api = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  withXSRFToken: true,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
})

let unauthorizedHandler: (() => void) | null = null

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorResponse>) => {
    const status = error.response?.status
    const requestUrl = error.config?.url || ''

    if (
      status === 401 &&
      !requestUrl.includes('/auth/login') &&
      !requestUrl.includes('/auth/me')
    ) {
      unauthorizedHandler?.()
    }

    return Promise.reject(error)
  },
)

export async function ensureCsrfCookie(): Promise<void> {
  await axios.get(csrfCookieUrl, {
    withCredentials: true,
    headers: {
      Accept: 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
  })
}

export function extractApiErrorMessage(error: unknown, fallback = 'Terjadi kesalahan pada server.'): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const data = error.response?.data
    if (data?.errors) {
      const firstField = Object.keys(data.errors)[0]
      if (firstField && data.errors[firstField]?.length > 0) {
        return data.errors[firstField][0]
      }
    }
    if (data?.message) {
      return data.message
    }
    if (error.response?.status === 429) {
      return 'Terlalu banyak percobaan. Silakan tunggu beberapa saat.'
    }
    if (error.response?.status === 403) {
      return 'Anda tidak memiliki hak akses untuk tindakan ini.'
    }
    if (error.code === 'ERR_NETWORK') {
      return 'Tidak dapat terhubung ke server backend. Pastikan Laravel berjalan.'
    }
  }
  return fallback
}

export async function openOrDownloadProtectedFile(
  url: string,
  options: { downloadFilename?: string } = {},
): Promise<void> {
  const freshUrl = `${url}${url.includes('?') ? '&' : '?'}_t=${Date.now()}`
  const response = await axios.get<Blob>(freshUrl, {
    withCredentials: true,
    withXSRFToken: true,
    responseType: 'blob',
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
    },
  })

  const contentType = response.headers['content-type'] || response.data.type || 'application/octet-stream'
  const blob = new Blob([response.data], { type: String(contentType) })
  const blobUrl = URL.createObjectURL(blob)

  if (options.downloadFilename) {
    const link = document.createElement('a')
    link.href = blobUrl
    link.download = options.downloadFilename
    document.body.appendChild(link)
    link.click()
    link.remove()
  } else {
    window.open(blobUrl, '_blank', 'noopener')
  }

  window.setTimeout(() => {
    URL.revokeObjectURL(blobUrl)
  }, 60000)
}
