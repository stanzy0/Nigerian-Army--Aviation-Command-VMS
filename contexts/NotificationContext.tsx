'use client'

import { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react'
import { useNotificationRealtime } from '@/hooks/useNotificationRealtime'
import type { Notification } from '@/lib/types/notification'
import { getAuthHeaders } from '@/lib/client/api'
import { isDemoMode } from '@/lib/demo'
import { supabase } from '@/lib/supabase'

interface NotificationContextValue {
  notifications: Notification[]
  unreadCount: number
  loading: boolean
  refresh: () => Promise<void>
  markAsRead: (id: string) => Promise<void>
  markAllAsRead: () => Promise<void>
  deleteNotification: (id: string) => Promise<void>
  clearRead: () => Promise<void>
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined)

export function useNotifications() {
  const context = useContext(NotificationContext)
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider')
  }
  return context
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(() => !isDemoMode())
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const isAuthenticatedRef = useRef(false)

  const fetchNotifications = useCallback(async () => {
    if (!isAuthenticatedRef.current) return
    try {
      setLoading(true)
      const res = await fetch('/api/notifications?limit=100', {
        headers: await getAuthHeaders(),
      })
      if (!res.ok) return
      const json = await res.json()
      if (json.success && Array.isArray(json.data)) {
        setNotifications(json.data)
        const unreadFromData = json.data.filter((notification: Notification) => notification.is_read !== true).length
        const unreadFromServer = Number.isSafeInteger(json.unreadCount) ? json.unreadCount : 0
        setUnreadCount(Math.max(unreadFromServer, unreadFromData))
      }
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [])

  const markAsRead = useCallback(async (id: string) => {
    await fetch(`/api/notifications/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(await getAuthHeaders()),
      },
      body: JSON.stringify({ action: 'mark_read' }),
    })
    await fetchNotifications()
  }, [fetchNotifications])

  const markAllAsRead = useCallback(async () => {
    await fetch('/api/notifications', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(await getAuthHeaders()),
      },
      body: JSON.stringify({ action: 'mark_all_read' }),
    })
    await fetchNotifications()
  }, [fetchNotifications])

  const deleteNotification = useCallback(async (id: string) => {
    await fetch(`/api/notifications?id=${id}`, {
      method: 'DELETE',
      headers: await getAuthHeaders(),
    })
    await fetchNotifications()
  }, [fetchNotifications])

  const clearRead = useCallback(async () => {
    await fetch('/api/notifications?clear_read=true', {
      method: 'DELETE',
      headers: await getAuthHeaders(),
    })
    await fetchNotifications()
  }, [fetchNotifications])

  useNotificationRealtime(() => {
    fetchNotifications()
  })

  // Poll for new notifications as a fallback so the bell updates even when
  // realtime events are not delivered (e.g. Supabase Realtime not enabled on
  // the notifications table). Poll every 30 seconds.
  useEffect(() => {
    if (isDemoMode() || !isAuthenticated) return
    const interval = setInterval(fetchNotifications, 30000)
    return () => clearInterval(interval)
  }, [fetchNotifications, isAuthenticated])

  useEffect(() => {
    if (isDemoMode()) return

    let active = true
    let scheduledFetch: ReturnType<typeof setTimeout> | null = null
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const authenticated = Boolean(session?.user)
      isAuthenticatedRef.current = authenticated
      setIsAuthenticated(authenticated)

      if (scheduledFetch) {
        clearTimeout(scheduledFetch)
        scheduledFetch = null
      }

      if (authenticated) {
        scheduledFetch = setTimeout(() => {
          if (active && isAuthenticatedRef.current) {
            void fetchNotifications()
          }
        }, 0)
      } else {
        setNotifications([])
        setUnreadCount(0)
        setLoading(false)
      }
    })

    return () => {
      active = false
      if (scheduledFetch) clearTimeout(scheduledFetch)
      subscription.unsubscribe()
    }
  }, [fetchNotifications])

  return (
    <NotificationContext.Provider value={{ notifications, unreadCount, loading, refresh: fetchNotifications, markAsRead, markAllAsRead, deleteNotification, clearRead }}>
      {children}
    </NotificationContext.Provider>
  )
}
