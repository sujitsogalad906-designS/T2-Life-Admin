import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import {
  clearAuthToken,
  getCurrentUser,
  loginUser,
  registerUser,
  saveAuthToken,
} from '../services/api'
import type { AuthUser } from '../services/api'

interface AuthContextType {
  user: AuthUser | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = sessionStorage.getItem('life_admin_token')

    if (!token) {
      setLoading(false)
      return
    }

    getCurrentUser()
      .then(setUser)
      .catch(() => {
        clearAuthToken()
        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [])

  const login = async (email: string, password: string) => {
    const result = await loginUser(email, password)
    saveAuthToken(result.access_token)
    setUser(result.user)
  }

  const register = async (name: string, email: string, password: string) => {
    const result = await registerUser(name, email, password)
    saveAuthToken(result.access_token)
    setUser(result.user)
  }

  const logout = () => {
    clearAuthToken()
    setUser(null)
    window.location.assign('/login')
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
