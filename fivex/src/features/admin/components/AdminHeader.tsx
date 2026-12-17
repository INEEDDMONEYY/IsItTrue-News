
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Search,
  Bell,
  ChevronDown,
  ExternalLink,
  LogOut,
  Settings,
  UserRound,
  Menu,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/app/providers/AuthProvider'
import { notificationsApi } from '@/features/notifications/api/notifications.api'
import { NOTIFICATIONS_QUERY_KEY } from '@/features/notifications/hooks/useNotifications'
import { ADMIN_NAV } from '../constants/adminNav'

interface AdminHeaderProps {
  onMenuClick: () => void
}

function useCurrentSectionLabel(): string {
  const { pathname } = useLocation()

  const match = ADMIN_NAV.find((item) =>
    item.end
      ? pathname === item.to
      : pathname.startsWith(item.to),
  )

  return match?.label ?? 'Admin Panel'
}

export function AdminHeader({ onMenuClick }: AdminHeaderProps) {
  const { user, logout } = useAuth()
  const sectionLabel = useCurrentSectionLabel()
  const { data: notifications = [] } = useQuery({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    queryFn: notificationsApi.listMine,
    refetchInterval: 30_000,
  })
  const unreadCount = notifications.filter((notification) => !notification.read).length
  const navigate = useNavigate()

  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isMenuOpen) return

    function handleClickOutside(event: MouseEvent) {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target as Node)
      ) {
        setIsMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isMenuOpen])

  const handleLogout = async () => {
    setIsMenuOpen(false)
    await logout()
    navigate('/login')
  }

  return (
    <header className="h-16 shrink-0 flex items-center gap-4 px-4 sm:px-6 md:px-8 bg-bg border-b border-border">
      <button
        type="button"
        onClick={onMenuClick}
        aria-label="Open admin navigation"
        aria-controls="admin-mobile-drawer"
        className="md:hidden w-9 h-9 rounded-xl flex items-center justify-center text-text-muted hover:text-text hover:bg-surface-2 transition-colors"
      >
        <Menu className="w-5 h-5" />
      </button>

      <span className="text-sm font-medium text-heading truncate">
        {sectionLabel}
      </span>

      <div className="hidden md:flex items-center gap-2 ml-4 px-3.5 py-2 rounded-xl bg-surface border border-border w-72">
        <Search className="w-4 h-4 text-text-dim" />
        <input
          type="text"
          placeholder="Search..."
          aria-label="Search admin"
          className="bg-transparent text-sm text-text placeholder:text-text-dim focus:outline-none flex-1 min-w-0"
        />
      </div>

      <div className="flex-1" />

      <Link
        to="/"
        className="hidden sm:flex items-center gap-1.5 text-xs text-text-muted hover:text-text transition-colors"
      >
        View site
        <ExternalLink className="w-3.5 h-3.5" />
      </Link>

      <Link
        to="/admin/notifications"
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
        className="relative w-9 h-9 shrink-0 rounded-xl bg-surface border border-border flex items-center justify-center text-text-muted hover:text-text transition-colors"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 rounded-full bg-disputed text-[10px] font-medium leading-4 text-white text-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </Link>

      <div className="relative shrink-0" ref={menuRef}>
        <button
          type="button"
          onClick={() => setIsMenuOpen((open) => !open)}
          aria-expanded={isMenuOpen}
          aria-haspopup="menu"
          className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full border border-border hover:border-accent-border transition-colors"
        >
          <div className="w-8 h-8 rounded-full bg-accent-bg flex items-center justify-center text-xs font-medium text-accent">
            {user?.name?.[0]?.toUpperCase() ?? '?'}
          </div>

          <span className="hidden sm:block text-sm text-text max-w-32 truncate">
            {user?.name}
          </span>

          <ChevronDown
            className={`w-3.5 h-3.5 text-text-muted transition-transform ${
              isMenuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {isMenuOpen && (
          <div
            role="menu"
            className="absolute right-0 top-[calc(100%+8px)] w-52 rounded-xl border border-border bg-surface shadow-lg py-1.5 z-30"
          >
            <div className="px-3.5 py-2 mb-1 border-b border-border">
              <p className="text-sm font-medium text-heading truncate">
                {user?.name}
              </p>
              <p className="text-xs text-text-dim truncate">
                {user?.email}
              </p>
            </div>

            <Link
              to={`/authors/${user?.id ?? ''}`}
              onClick={() => setIsMenuOpen(false)}
              role="menuitem"
              className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-text hover:bg-surface-2 transition-colors"
            >
              <UserRound className="w-4 h-4" />
              View profile
            </Link>

            <Link
              to="/admin/settings"
              onClick={() => setIsMenuOpen(false)}
              role="menuitem"
              className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-text hover:bg-surface-2 transition-colors"
            >
              <Settings className="w-4 h-4" />
              Account settings
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              role="menuitem"
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-disputed hover:bg-surface-2 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          </div>
        )}
      </div>
    </header>
  )
}
