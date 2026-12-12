import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { api } from '../services/api'
import type { User, AuthTokens } from '../types/auth'

type DemoRole = 'farmer' | 'consumer' | 'transport' | 'admin'

interface AuthContextType {
  user: User | null
  tokens: AuthTokens | null
  loading: boolean
  login: (email: string, password: string) => Promise<User>
  demoLogin: (role: DemoRole, userId?: string) => Promise<User>
  register: (data: RegisterData) => Promise<User>
  logout: () => Promise<void>
  refreshToken: () => Promise<void>
  updateUser: (user: Partial<User>) => void
  saveProfile: (data: ProfileUpdateData) => Promise<User>
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
}

interface ProfileUpdateData {
  name?: string
  phone?: string
  village?: string
  district?: string
  state?: string
  preferredLanguage?: 'hi' | 'en'
}

interface RegisterData {
  name: string
  email: string
  password: string
  role: DemoRole
  phone?: string
  village?: string
  district?: string
  state?: string
  preferredLanguage?: 'hi' | 'en'
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [tokens, setTokens] = useState<AuthTokens | null>(null)
  const [loading, setLoading] = useState(true)

  const persistSession = (userData: User, tokensData: AuthTokens) => {
    setUser(userData)
    setTokens(tokensData)
    localStorage.setItem('auth_tokens', JSON.stringify(tokensData))
    localStorage.setItem('auth_user', JSON.stringify(userData))
    api.setTokens(tokensData)
  }

  const loadStoredAuth = useCallback(async () => {
    const storedTokens = localStorage.getItem('auth_tokens')
    const storedUser = localStorage.getItem('auth_user')

    if (storedTokens && storedUser) {
      try {
        const parsedTokens = JSON.parse(storedTokens) as AuthTokens
        const parsedUser = JSON.parse(storedUser) as User
        setTokens(parsedTokens)
        setUser(parsedUser)
        api.setTokens(parsedTokens)
        try {
          const meRes = await api.get<{ user: User }>('/auth/me')
          setUser(meRes.data.user)
          localStorage.setItem('auth_user', JSON.stringify(meRes.data.user))
        } catch {
          setUser(null)
          setTokens(null)
          localStorage.removeItem('auth_tokens')
          localStorage.removeItem('auth_user')
          api.clearTokens()
        }
      } catch {
        localStorage.removeItem('auth_tokens')
        localStorage.removeItem('auth_user')
      }
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    loadStoredAuth()
  }, [loadStoredAuth])

  const login = async (email: string, password: string) => {
    const response = await api.post<{ user: User; tokens: AuthTokens }>('/auth/login', { email, password })
    const { user: userData, tokens: tokensData } = response.data
    persistSession(userData, tokensData)
    return userData
  }

  const demoLogin = async (role: DemoRole, userId?: string) => {
    const response = await api.post<{ user: User; tokens: AuthTokens }>('/auth/demo-login', { role, userId })
    const { user: userData, tokens: tokensData } = response.data
    persistSession(userData, tokensData)
    return userData
  }

  const register = async (data: RegisterData) => {
    const response = await api.post<{ user: User; tokens: AuthTokens }>('/auth/register', data)
    const { user: userData, tokens: tokensData } = response.data
    persistSession(userData, tokensData)
    return userData
  }

  const logout = async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      // Ignore logout errors
    }
    setUser(null)
    setTokens(null)
    localStorage.removeItem('auth_tokens')
    localStorage.removeItem('auth_user')
    api.clearTokens()
  }

  const refreshToken = async () => {
    if (!tokens?.refreshToken) throw new Error('No refresh token')
    const response = await api.post<AuthTokens>('/auth/refresh', { refreshToken: tokens.refreshToken })
    const newTokens = response.data
    setTokens(newTokens)
    localStorage.setItem('auth_tokens', JSON.stringify(newTokens))
    api.setTokens(newTokens)
  }

  const updateUser = (userData: Partial<User>) => {
    if (user) {
      const updatedUser = { ...user, ...userData }
      setUser(updatedUser)
      localStorage.setItem('auth_user', JSON.stringify(updatedUser))
    }
  }

  const saveProfile = async (data: ProfileUpdateData) => {
    const response = await api.patch<{ user: User }>('/auth/me', data)
    const updatedUser = response.data.user
    setUser(updatedUser)
    localStorage.setItem('auth_user', JSON.stringify(updatedUser))
    return updatedUser
  }

  const changePassword = async (currentPassword: string, newPassword: string) => {
    await api.post('/auth/change-password', { currentPassword, newPassword })
  }

  return (
    <AuthContext.Provider value={{ user, tokens, loading, login, demoLogin, register, logout, refreshToken, updateUser, saveProfile, changePassword }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
