import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, tokens } from '../lib/api.js'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(!!tokens.get())
  const [loginOpen, setLoginOpen] = useState(false) // the sign-in pop-up

  // Restore the session on first load.
  useEffect(() => {
    if (!tokens.get()) return
    api('/auth/me/').then(setUser).catch(() => tokens.clear()).finally(() => setLoading(false))
  }, [])

  const authenticate = useCallback(async (path, body) => {
    const data = await api(path, { method: 'POST', body, auth: false })
    tokens.set({ access: data.access, refresh: data.refresh })
    setUser(data.user)
    return data.user
  }, [])

  const value = useMemo(() => ({
    user, loading, loginOpen, setLoginOpen,
    login: (email, password) => authenticate('/auth/login/', { email, password }),
    sendCode: (form) => api('/auth/register/code/', { method: 'POST', body: form, auth: false }), // texts a code to form.phone
    register: (form) => authenticate('/auth/register/', form),
    logout: () => { tokens.clear(); setUser(null) },
    updateUser: setUser, // after the account page saves the customer's details
  }), [user, loading, loginOpen, authenticate])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
