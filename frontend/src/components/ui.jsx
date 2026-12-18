import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export const Spinner = () => (
  <div className="flex justify-center py-24" role="status" aria-label="Loading">
    <div className="w-8 h-8 rounded-full border-2 border-gray-300 border-t-accent animate-spin" />
  </div>
)

export const ErrorBox = ({ children }) => (
  <p role="alert" className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">{children}</p>
)

export function PageHeader({ label, title, children }) {
  return (
    <div className="page-x pt-6 lg:pt-8 pb-6 lg:pb-8">
      {label && <p className="label mb-2">{label}</p>}
      <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-light leading-tight tracking-tight">{title}</h1>
      {children}
    </div>
  )
}

export function Field({ label, id, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs text-gray-600 mb-2">{label}</label>
      <input id={id} className="input" {...props} />
    </div>
  )
}

export function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <Spinner />
  return user ? children : <Navigate to="/account" state={{ from: loc.pathname }} replace />
}

export const EmptyState = ({ title, cta = 'Shop products', to = '/products' }) => (
  <div className="page-x py-24 text-center">
    <p className="text-xl font-light mb-8">{title}</p>
    <Link to={to} className="btn">{cta}</Link>
  </div>
)
