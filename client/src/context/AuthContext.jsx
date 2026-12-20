import { useCallback, useEffect, useMemo, useState } from 'react'
import * as authService from '../services/auth.service'
import { TOKEN_KEY, USER_KEY } from '../services/httpClient'
import { AuthContext } from './authContextInstance'

function readStoredUser() {
  try {
    const stored = localStorage.getItem(USER_KEY)
    return stored ? JSON.parse(stored) : null
  } catch {
    localStorage.removeItem(USER_KEY)
    return null
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY))
  const [user, setUser] = useState(readStoredUser)
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)))

  const persistSession = useCallback((data) => {
    localStorage.setItem(TOKEN_KEY, data.token)
    localStorage.setItem(USER_KEY, JSON.stringify(data.user))
    setToken(data.token)
    setUser(data.user)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    setToken(null)
    setUser(null)
  }, [])

  const login = useCallback(async (credentials) => {
    const { data } = await authService.login(credentials)
    persistSession(data)
    return data.user
  }, [persistSession])

  const register = useCallback(async (details) => {
    const { data } = await authService.register(details)
    persistSession(data)
    return data.user
  }, [persistSession])

  useEffect(() => {
    let active = true
    if (!token) {
      return () => { active = false }
    }

    authService.getCurrentUser()
      .then(({ data }) => {
        if (active) {
          setUser(data.user)
          localStorage.setItem(USER_KEY, JSON.stringify(data.user))
        }
      })
      .catch(() => {
        if (active) logout()
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [token, logout])

  const value = useMemo(
    () => ({ token, user, loading, isAuthenticated: Boolean(token && user), login, register, logout }),
    [token, user, loading, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
