import { NavLink } from 'react-router-dom'
import { NAV } from './Navbar.jsx'

export default function MobileTabBar() {
  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-6 py-4 z-50">
      <div className="flex items-center justify-around">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `text-black text-sm ${isActive ? 'font-medium' : 'font-normal'}`}>{n.label}</NavLink>
        ))}
      </div>
    </div>
  )
}
