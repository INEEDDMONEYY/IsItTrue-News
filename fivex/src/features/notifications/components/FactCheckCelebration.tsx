import { useEffect, useState, type CSSProperties } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/app/providers/AuthProvider'
import { notificationsApi } from '../api/notifications.api'
import type { Notification } from '../types/notification.types'

const PIECE_COLORS = ['#16a34a', '#f59e0b', '#3b82f6', '#ec4899', '#8b5cf6']

export function FactCheckCelebration() {
  const { user } = useAuth()
  const [activeNotification, setActiveNotification] = useState<Notification | null>(null)
  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications', 'mine'],
    queryFn: notificationsApi.listMine,
    enabled: user?.role === 'author',
    refetchInterval: 30_000,
  })

  useEffect(() => {
    if (user?.role !== 'author') return
    const published = notifications.find(
      (notification) =>
        !notification.read &&
        notification.type === 'fact-check' &&
        notification.title === 'Your article was fact-checked',
    )
    if (!published) return

    const seenKey = `fact-check-celebrated:${published.id}`
    if (sessionStorage.getItem(seenKey)) return
    sessionStorage.setItem(seenKey, 'true')
    const activationTimer = window.setTimeout(() => setActiveNotification(published), 0)
    const dismissalTimer = window.setTimeout(() => setActiveNotification(null), 5000)
    return () => {
      window.clearTimeout(activationTimer)
      window.clearTimeout(dismissalTimer)
    }
  }, [notifications, user?.role])

  if (!activeNotification) return null

  return (
    <>
      <style>{`
        @keyframes fact-check-confetti-fall {
          0% { transform: translate3d(0, -12vh, 0) rotate(0deg); opacity: 1; }
          100% { transform: translate3d(var(--drift), 110vh, 0) rotate(720deg); opacity: 0.15; }
        }
        @media (prefers-reduced-motion: reduce) {
          .fact-check-confetti-piece { display: none; }
        }
      `}</style>
      <div className="pointer-events-none fixed inset-0 z-[100] overflow-hidden" aria-live="polite">
        {Array.from({ length: 52 }, (_, index) => (
          <span
            key={index}
            className="fact-check-confetti-piece absolute top-0 h-3 w-2 rounded-sm"
            style={{
              left: `${(index * 37) % 100}%`,
              background: PIECE_COLORS[index % PIECE_COLORS.length],
              animation: `fact-check-confetti-fall ${2.4 + (index % 7) * 0.2}s ease-out ${index % 10 * 0.04}s forwards`,
              '--drift': `${((index * 29) % 180) - 90}px`,
            } as CSSProperties}
          />
        ))}
        <div className="absolute left-1/2 top-6 -translate-x-1/2 rounded-xl border border-verified/30 bg-surface px-5 py-3 text-center shadow-lg">
          <p className="text-sm font-semibold text-heading">Fact-check complete</p>
          <p className="mt-0.5 max-w-sm text-xs text-text-muted">{activeNotification.message}</p>
        </div>
      </div>
    </>
  )
}
