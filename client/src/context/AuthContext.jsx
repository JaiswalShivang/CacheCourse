import { createContext, useContext, useState, useCallback } from 'react'
import api from '../lib/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('cc_user')
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  })

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/login', { email, password })
    localStorage.setItem('cc_token', data.access_token)
    localStorage.setItem('cc_user', JSON.stringify({ user_id: data.user_id, email: data.email }))
    setUser({ user_id: data.user_id, email: data.email })
    return data
  }, [])

  const register = useCallback(async (email, password) => {
    const { data } = await api.post('/register', { email, password })
    localStorage.setItem('cc_token', data.access_token)
    localStorage.setItem('cc_user', JSON.stringify({ user_id: data.user_id, email: data.email }))
    setUser({ user_id: data.user_id, email: data.email })
    return data
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('cc_token')
    localStorage.removeItem('cc_user')
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider value={{ user, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
