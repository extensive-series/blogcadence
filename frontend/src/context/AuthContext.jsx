import React, { createContext, useContext, useState, useEffect, useRef } from 'react'
import axios from 'axios'

// ── Token storage strategy ────────────────────────────────────
// Primary:  in-memory (module-level variable) — survives re-renders,
//           invisible to XSS scripts that read storage APIs.
// Fallback: sessionStorage — shared across tabs in the same browser
//           window, but NOT shared across separate windows. This gives
//           the correct behaviour:
//             • Same window new tab → already logged in → redirect to dashboard
//             • New browser window  → fresh session → login page shown
//           This allows multi-account use (e.g. admin + user simultaneously
//           in separate windows) while preventing accidental login page
//           access within the same window session.
let _memoryToken = null

const TokenStore = {
  get()   { return _memoryToken || sessionStorage.getItem('_bc_t') || null },
  set(t)  {
    _memoryToken = t
    try { sessionStorage.setItem('_bc_t', t) }    catch (_) {}
    // Clean up legacy keys from previous implementations
    try { localStorage.removeItem('_bc_t') }      catch (_) {}
    try { localStorage.removeItem('cf_token') }   catch (_) {}
  },
  clear() {
    _memoryToken = null
    try { sessionStorage.removeItem('_bc_t') }    catch (_) {}
    try { localStorage.removeItem('_bc_t') }      catch (_) {}
    try { localStorage.removeItem('cf_token') }   catch (_) {}
  },
  // Migrate tokens from any legacy key to the current key
  migrate() {
    try {
      const legacy = localStorage.getItem('_bc_t') || sessionStorage.getItem('_s') || localStorage.getItem('cf_token')
      if (legacy) { this.set(legacy); return legacy }
    } catch (_) {}
    return null
  }
}

const API = axios.create({ baseURL: '/api' })

API.interceptors.request.use(cfg => {
  const token = TokenStore.get()
  if (token) cfg.headers.Authorization = `Bearer ${token}`
  return cfg
})

// Only hard-redirect to /login on 401 from protected pages.
// Skip redirect if already on a public path to avoid reload loops.
const PUBLIC_PATHS = ['/login', '/register', '/forgot-password', '/reset-password', '/verify-email']

API.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      TokenStore.clear()
      const isPublicPath = PUBLIC_PATHS.some(p => window.location.pathname.startsWith(p))
      if (!isPublicPath) {
        window.location.href = '/login'
      }
    }
    return Promise.reject(err)
  }
)

export { API }

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser]                 = useState(null)
  const [subscription, setSubscription] = useState(null)
  const [loading, setLoading]           = useState(true)
  const migrated                        = useRef(false)

  useEffect(() => {
    if (!migrated.current) { migrated.current = true; TokenStore.migrate() }
    const token = TokenStore.get()
    if (token) {
      API.get('/auth/me')
        .then(res => { setUser(res.data.user); setSubscription(res.data.subscription) })
        .catch(err => {
          // Only clear token on 401 (invalid/expired).
          // Network errors or 5xx must NOT wipe a valid session.
          if (err.response?.status === 401) {
            TokenStore.clear()
          }
        })
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  const login = async (email, password) => {
    const res = await API.post('/auth/login', { email, password })
    TokenStore.set(res.data.token)
    setUser(res.data.user)
    setSubscription(res.data.subscription || null)
    return res.data
  }

  const register = async (data) => {
    const res = await API.post('/auth/register', data)
    if (res.data.token) { TokenStore.set(res.data.token); setUser(res.data.user) }
    return res.data
  }

  const logout = () => {
    TokenStore.clear()
    setUser(null)
    setSubscription(null)
    window.location.href = '/'
  }

  const refreshUser = async () => {
    const res = await API.get('/auth/me')
    setUser(res.data.user)
    setSubscription(res.data.subscription)
  }

  return (
    <AuthContext.Provider value={{ user, subscription, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
