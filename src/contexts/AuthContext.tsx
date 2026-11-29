import { createContext, useContext, useEffect, useState } from 'react'
import { decodeJwtPayload, isExpired } from '../utils/jwt'
import { installSessionExpiryHandler, loginPathFor } from '../utils/session'

const API_URL = import.meta.env.VITE_API_URL || 'https://senior-api.zoryuz.com'

type AuthContextType = {
  token: string | null
  setToken: (t: string | null) => void
  /** Ends the session and leaves for `to` without re-rendering the current screen. */
  logout: (to?: string) => void
  isAuthenticated: boolean
  role: string | null
  userName: string | null
  userEmail: string | null
}

const AuthContext = createContext<AuthContextType>({
  token: null,
  setToken: () => {},
  logout: () => {},
  isAuthenticated: false,
  role: null,
  userName: null,
  userEmail: null,
})

function str(v: unknown): string | null {
  return typeof v === 'string' && v ? v : null
}
function decodeRole(token: string | null): string | null {
  return str(decodeJwtPayload(token)?.role)
}
function decodeUser(token: string | null) {
  const p = decodeJwtPayload(token)
  return { name: str(p?.name) ?? str(p?.companyName), email: str(p?.email) }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setTokenState] = useState<string | null>(null)
  const [checked, setChecked] = useState(false)

  useEffect(() => {
    const raw = localStorage.getItem('token')
    if (!raw) {
      localStorage.clear()
      setTokenState(null)
      setChecked(true)
      return
    }
    const payload = decodeJwtPayload(raw)
    if (!payload) {
      localStorage.clear()
      setTokenState(null)
    } else if (isExpired(payload)) {
      // keep other local data (drafts); only the session is gone
      localStorage.removeItem('token')
      setTokenState(null)
    } else {
      setTokenState(raw)
    }
    setChecked(true)
  }, [])

  useEffect(() => {
    installSessionExpiryHandler(API_URL, () => {
      localStorage.removeItem('token')
      const here = window.location.pathname + window.location.search
      window.location.replace(loginPathFor(here, true))
    })
  }, [])

  if (!checked) return null

  const setToken = (t: string | null) => {
    if (t) {
      localStorage.setItem('token', t)
    } else {
      localStorage.removeItem('token')
    }
    setTokenState(t)
  }

  // Navigates away without touching React state: clearing the token in state would
  // re-render the protected screen first and the route guard would send it to /entrar.
  const logout = (to = '/') => {
    localStorage.removeItem('token')
    window.location.href = to
  }

  const role = decodeRole(token)
  const { name: userName, email: userEmail } = decodeUser(token) || { name: null, email: null }

  return (
    <AuthContext.Provider value={{ token, setToken, logout, isAuthenticated: !!token, role, userName, userEmail }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
