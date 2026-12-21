import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Activity,
  Bell,
  CalendarDays,
  ClipboardCheck,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ScanLine,
  X,
} from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { listNotifications, markNotificationRead } from '../services/notification.service'
import { formatDateTime } from '../utils/pageHelpers'

const navigation = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, roles: ['student', 'incharge', 'admin'] },
  { label: 'Equipment', to: '/equipment', icon: Package, roles: ['student', 'incharge', 'admin'] },
  { label: 'Bookings', to: '/bookings', icon: CalendarDays, roles: ['student', 'incharge', 'admin'] },
  { label: 'My activity', to: '/transactions', icon: Activity, roles: ['student'] },
  { label: 'Checkout & return', to: '/checkout', icon: ScanLine, roles: ['student'] },
  { label: 'Inspections', to: '/inspections', icon: ClipboardCheck, roles: ['incharge', 'admin'] },
]

function initials(user) {
  return user?.name?.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'U'
}

export default function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const notificationRef = useRef(null)

  useEffect(() => {
    let active = true
    listNotifications()
      .then(({ data }) => {
        if (active) setNotifications(data.notifications || [])
      })
      .catch(() => {
        if (active) setNotifications([])
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    function handleOutsideClick(event) {
      if (!notificationRef.current?.contains(event.target)) setNotificationsOpen(false)
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  async function handleRead(notification) {
    if (!notification.isRead) {
      try {
        const { data } = await markNotificationRead(notification._id)
        setNotifications((current) => current.map((item) => item._id === notification._id ? data.notification : item))
      } catch {
        return
      }
    }
  }

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  const visibleNavigation = navigation.filter((item) => item.roles.includes(user?.role))
  const unreadCount = notifications.filter((notification) => !notification.isRead).length

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {sidebarOpen && (
        <button
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-slate-950/45 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-[#0F172A] text-white shadow-xl transition-transform lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-20 items-center justify-between border-b border-white/10 px-6">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-teal-500 text-navy-950">
              <FlaskConical size={21} />
            </div>
            <div>
              <p className="text-sm font-bold tracking-wide">EQUIP LAB</p>
              <p className="text-xs text-slate-400">Equipment accountability</p>
            </div>
          </div>
          <button className="rounded-lg p-2 text-slate-300 hover:bg-white/10 lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Close menu">
            <X size={20} />
          </button>
        </div>
        <div className="px-5 pt-7">
          <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Workspace</p>
          <nav className="space-y-1">
            {visibleNavigation.map(({ label, to, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300 ${isActive ? 'bg-teal-400/15 text-teal-100' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
              >
                <Icon size={18} />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="mt-auto border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-full bg-teal-500/15 text-sm font-semibold text-teal-300">
              {initials(user)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{user?.name}</p>
              <p className="truncate text-xs capitalize text-slate-400">{user?.role}</p>
            </div>
            <button onClick={handleLogout} aria-label="Sign out" title="Sign out" className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white">
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <div className="min-h-screen lg:pl-72">
        <header className="sticky top-0 z-20 flex h-20 items-center justify-between border-b border-slate-200 bg-white/95 px-4 shadow-sm backdrop-blur sm:px-8">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} aria-label="Open menu" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden">
              <Menu size={21} />
            </button>
            <div>
              <p className="text-sm font-semibold text-slate-800">Laboratory workspace</p>
              <p className="hidden text-xs text-slate-500 sm:block">Track equipment, bookings, and condition history</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative" ref={notificationRef}>
              <button
                aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
                onClick={() => setNotificationsOpen((open) => !open)}
                className="relative grid size-10 place-items-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <Bell size={19} />
                {unreadCount > 0 && <span className="absolute right-2 top-2 size-2 rounded-full bg-rose-500 ring-2 ring-white" />}
              </button>
              {notificationsOpen && (
                <div className="absolute right-0 mt-3 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <p className="text-sm font-semibold">Notifications</p>
                    <span className="text-xs text-slate-500">{unreadCount} unread</span>
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-8 text-center text-sm text-slate-500">You’re all caught up.</p>
                    ) : notifications.slice(0, 8).map((notification) => (
                      <button
                        key={notification._id}
                        onClick={() => handleRead(notification)}
                        className={`block w-full border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50 ${notification.isRead ? '' : 'bg-blue-50/50'}`}
                      >
                        <p className="text-sm text-slate-800">{notification.message}</p>
                        <p className="mt-1 text-xs text-slate-500">{formatDateTime(notification.createdAt)}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="hidden items-center gap-2 sm:flex">
              <div className="grid size-9 place-items-center rounded-full bg-blue-50 text-xs font-semibold text-brand-700">{initials(user)}</div>
              <div className="max-w-36">
                <p className="truncate text-xs font-semibold text-slate-800">{user?.name}</p>
                <p className="text-[11px] capitalize text-slate-500">{user?.role}</p>
              </div>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-7 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
