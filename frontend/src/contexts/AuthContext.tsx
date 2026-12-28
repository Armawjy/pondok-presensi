import { createContext, useCallback, useEffect, useState, type ReactNode } from 'react'
import { setUnauthorizedHandler } from '../services/api'
import { fetchMeRequest, loginRequest, logoutRequest } from '../services/authService'
import type { LoginPayload, User } from '../types/auth'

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

  const refreshUser = useCallback(async (): Promise<User | null> => {
    try {
      const currentUser = await fetchMeRequest()
      setUser(currentUser)
      return currentUser
    } catch {
      setUser(null)
      return null
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null)
    })

    void refreshUser()

    return () => {
      setUnauthorizedHandler(null)
    }
  }, [refreshUser])

  const login = useCallback(async (payload: LoginPayload): Promise<User> => {
    const response = await loginRequest(payload)
    setUser(response.user)
    return response.user
  }, [])

  const logout = useCallback(async (): Promise<void> => {
    try {
      await logoutRequest()
    } finally {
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
