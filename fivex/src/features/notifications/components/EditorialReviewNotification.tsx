import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CalendarCheck } from 'lucide-react'
import { useAuth } from '@/app/providers/AuthProvider'
import { notificationsApi } from '../api/notifications.api'
import type { Notification } from '../types/notification.types'

export function EditorialReviewNotification() {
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

    const review = notifications.find(
      (notification) =>
        !notification.read &&
        notification.type === 'editorial' &&
        notification.title === 'Your article is being reviewed',
    )
    if (!review) return

    const seenKey = `editorial-review-noticed:${review.id}`
    if (sessionStorage.getItem(seenKey)) return

    sessionStorage.setItem(seenKey, 'true')
    const activationTimer = window.setTimeout(() => setActiveNotification(review), 0)
    const dismissalTimer = window.setTimeout(() => setActiveNotification(null), 5000)

    return () => {
      window.clearTimeout(activationTimer)
      window.clearTimeout(dismissalTimer)
    }
  }, [notifications, user?.role])

  if (!activeNotification) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-[100] flex max-w-sm items-start gap-3 rounded-xl border border-sky-300/60 bg-card p-4 shadow-xl"
    >
      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
        <CalendarCheck className="size-4" />
      </div>
      <div>
        <p className="text-sm font-semibold text-heading">Article update</p>
        <p className="mt-0.5 text-xs leading-relaxed text-text-muted">{activeNotification.message}</p>
      </div>
    </div>
  )
}
