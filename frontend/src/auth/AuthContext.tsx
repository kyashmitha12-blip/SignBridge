import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { authApi, userApi } from '../api/backend'
import { clearStoredSession, getStoredToken } from '../api/client'
import type { User } from '../api/types'

interface AuthContextValue {
  user: User | null
  token: string | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, fullName: string) => Promise<void>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

function tokenIsExpired(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]))
    return typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()
  } catch {
    return true
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => {
    const stored = getStoredToken()
    if (stored && tokenIsExpired(stored)) {
      clearStoredSession()
      return null
    }
    return stored
  })
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshUser = async () => {
    if (!token) {
      setUser(null)
      setLoading(false)
      return
    }
    try {
      setUser(await userApi.getMe())
    } catch {
      clearStoredSession()
      setToken(null)
      setUser(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refreshUser()
  }, [token])

  const login = async (email: string, password: string) => {
    const result = await authApi.login(email, password)
    localStorage.setItem('signbridge_token', result.access_token)
    setToken(result.access_token)
  }

  const register = async (email: string, password: string, fullName: string) => {
    await authApi.register(email, password, fullName)
  }

  const logout = async () => {
    try {
      if (token) await authApi.logout()
    } finally {
      clearStoredSession()
      setToken(null)
      setUser(null)
    }
  }

  const value = useMemo(
    () => ({ user, token, loading, login, register, logout, refreshUser }),
    [user, token, loading],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
