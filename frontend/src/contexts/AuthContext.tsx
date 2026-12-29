import { createContext, useCallback, useEffect, useState, type ReactNode } from 'react'
import { setUnauthorizedHandler } from '../services/api'
import { fetchMeRequest, loginRequest, logoutRequest } from '../services/authService'
import type { LoginPayload, User } from '../types/auth'

const TAB_SESSION_KEY = 'pondok_tab_session_active'
const HIDDEN_AT_KEY = 'pondok_tab_hidden_at'
export const AUTO_LOGOUT_NOTICE_KEY = 'pondok_auto_logout_notice'
const BACKGROUND_GRACE_MS = 60_000

function getSessionItem(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key)
  } catch {
    return null
  }
}

function setSessionItem(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value)
  } catch {
    // ignore storage errors
  }
}

function removeSessionItem(key: string): void {
  try {
    window.sessionStorage.removeItem(key)
  } catch {
    // ignore storage errors
  }
}

export interface AuthContextValue {
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
  login: (payload: LoginPayload) => Promise<User>
  logout: () => Promise<void>
  refreshUser: () => Promise<User | null>
  updateUser: (nextUser: User) => void
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)

  const forceExpireSession = useCallback(async (notice: string): Promise<void> => {
    removeSessionItem(TAB_SESSION_KEY)
    removeSessionItem(HIDDEN_AT_KEY)
    setSessionItem(AUTO_LOGOUT_NOTICE_KEY, notice)
    setUser(null)
    try {
      await logoutRequest()
    } catch {
      // ignore network error during forced session cleanup
    }
  }, [])

  const refreshUser = useCallback(async (): Promise<User | null> => {
    const hasTabSession = getSessionItem(TAB_SESSION_KEY) === '1'

    try {
      const currentUser = await fetchMeRequest()

      if (!hasTabSession) {
        removeSessionItem(HIDDEN_AT_KEY)
        setSessionItem(
          AUTO_LOGOUT_NOTICE_KEY,
          'Sesi sebelumnya ditutup otomatis karena aplikasi/tab sempat ditutup. Silakan login kembali.',
        )
        setUser(null)
        void logoutRequest().catch(() => {})
        return null
      }

      setUser(currentUser)
      return currentUser
    } catch {
      removeSessionItem(TAB_SESSION_KEY)
      removeSessionItem(HIDDEN_AT_KEY)
      setUser(null)
      return null
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      removeSessionItem(TAB_SESSION_KEY)
      removeSessionItem(HIDDEN_AT_KEY)
      setUser(null)
    })

    void refreshUser()

    return () => {
      setUnauthorizedHandler(null)
    }
  }, [refreshUser])

  useEffect(() => {
    if (!user) return

    const checkBackgroundExpiry = () => {
      const hiddenAtRaw = getSessionItem(HIDDEN_AT_KEY)
      removeSessionItem(HIDDEN_AT_KEY)
      const hiddenAt = Number(hiddenAtRaw || 0)
      if (hiddenAt > 0 && Date.now() - hiddenAt >= BACKGROUND_GRACE_MS) {
        void forceExpireSession(
          'Sesi berakhir otomatis karena aplikasi sempat ditinggalkan tanpa keluar. Silakan login kembali.',
        )
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        setSessionItem(HIDDEN_AT_KEY, String(Date.now()))
      } else if (document.visibilityState === 'visible') {
        checkBackgroundExpiry()
      }
    }

    const handlePageShow = () => {
      checkBackgroundExpiry()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('pageshow', handlePageShow)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('pageshow', handlePageShow)
    }
  }, [user, forceExpireSession])

  const login = useCallback(async (payload: LoginPayload): Promise<User> => {
    const response = await loginRequest({ ...payload, remember: false })
    setSessionItem(TAB_SESSION_KEY, '1')
    removeSessionItem(HIDDEN_AT_KEY)
    removeSessionItem(AUTO_LOGOUT_NOTICE_KEY)
    setUser(response.user)
    return response.user
  }, [])

  const logout = useCallback(async (): Promise<void> => {
    try {
      await logoutRequest()
    } finally {
      removeSessionItem(TAB_SESSION_KEY)
      removeSessionItem(HIDDEN_AT_KEY)
      removeSessionItem(AUTO_LOGOUT_NOTICE_KEY)
      setUser(null)
    }
  }, [])

  const updateUser = useCallback((nextUser: User): void => {
    setUser(nextUser)
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: user !== null,
        login,
        logout,
        refreshUser,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
