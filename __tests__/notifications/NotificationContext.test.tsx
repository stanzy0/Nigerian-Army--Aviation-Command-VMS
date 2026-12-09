import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NotificationProvider, useNotifications } from '@/contexts/NotificationContext'

const mocks = vi.hoisted(() => ({
  authCallback: null as unknown,
  unsubscribe: vi.fn(),
}))

vi.mock('@/hooks/useNotificationRealtime', () => ({
  useNotificationRealtime: vi.fn(),
}))

vi.mock('@/lib/demo', () => ({
  isDemoMode: () => false,
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      onAuthStateChange: (callback: unknown) => {
        mocks.authCallback = callback
        return { data: { subscription: { unsubscribe: mocks.unsubscribe } } }
      },
    },
  },
}))

vi.mock('@/lib/client/api', () => ({
  getAuthHeaders: vi.fn(async () => new Headers()),
}))

type AuthCallback = (event: string, session: { user: { id: string } } | null) => void

function UnreadCountDisplay() {
  const { unreadCount } = useNotifications()
  return <span>Unread: {unreadCount}</span>
}

describe('NotificationProvider authentication polling', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.useFakeTimers()
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: [], unreadCount: 0 }),
    })
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('does not request notifications while signed out and starts polling after sign-in', async () => {
    const { unmount } = render(
      <NotificationProvider>
        <div />
      </NotificationProvider>
    )
    const notifyAuth = mocks.authCallback as AuthCallback

    await act(async () => {
      notifyAuth('INITIAL_SESSION', null)
      await vi.advanceTimersByTimeAsync(60000)
    })
    expect(fetchMock).not.toHaveBeenCalled()

    await act(async () => {
      notifyAuth('SIGNED_IN', { user: { id: 'user-1' } })
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000)
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)

    await act(async () => {
      notifyAuth('SIGNED_OUT', null)
      await vi.advanceTimersByTimeAsync(60000)
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)

    unmount()
    expect(mocks.unsubscribe).toHaveBeenCalledOnce()
  })

  it('counts unread notifications from the response when the server aggregate is zero', async () => {
    const notifications = Array.from({ length: 17 }, (_, index) => ({
      id: `notification-${index}`,
      user_id: 'user-1',
      recipient_role: null,
      title: 'Visitor update',
      message: 'A visitor update is available.',
      type: 'info',
      related_type: null,
      related_id: null,
      is_read: false,
      created_at: new Date().toISOString(),
    }))
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, data: notifications, unreadCount: 0 }),
    })

    render(
      <NotificationProvider>
        <UnreadCountDisplay />
      </NotificationProvider>
    )

    await act(async () => {
      const notifyAuth = mocks.authCallback as AuthCallback
      notifyAuth('SIGNED_IN', { user: { id: 'user-1' } })
      await vi.advanceTimersByTimeAsync(0)
    })

    expect(screen.getByText('Unread: 17')).toBeInTheDocument()
  })
})
