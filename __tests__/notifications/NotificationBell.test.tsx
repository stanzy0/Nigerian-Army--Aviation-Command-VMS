import { fireEvent, render, screen } from '@testing-library/react'
import { act } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import NotificationBell from '@/components/NotificationBell'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  notifications: [] as Array<{
    id: string
    title: string
    message: string
    type: string
    is_read: boolean
    created_at: string
    user_id: string
    recipient_role: null
    related_type: null
    related_id: null
  }>,
  markAsRead: vi.fn().mockResolvedValue(undefined),
  markAllAsRead: vi.fn().mockResolvedValue(undefined),
  deleteNotification: vi.fn().mockResolvedValue(undefined),
  clearRead: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('@/contexts/NotificationContext', () => ({
  useNotifications: () => ({
    notifications: mocks.notifications,
    unreadCount: mocks.notifications.filter((notification) => !notification.is_read).length,
    loading: false,
    markAsRead: mocks.markAsRead,
    markAllAsRead: mocks.markAllAsRead,
    deleteNotification: mocks.deleteNotification,
    clearRead: mocks.clearRead,
  }),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
}))

describe('NotificationBell', () => {
  beforeEach(() => {
    mocks.notifications = []
    vi.clearAllMocks()
  })

  it('closes the panel and opens the full view with a return route', () => {
    render(<NotificationBell />)
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }))

    fireEvent.click(screen.getByRole('button', { name: 'View All Notifications' }))

    expect(mocks.push).toHaveBeenCalledWith(
      `/notifications?returnTo=${encodeURIComponent(window.location.pathname)}`
    )
    expect(screen.queryByRole('dialog', { name: 'Notifications' })).not.toBeInTheDocument()
  })

  it('opens the notification panel when clicked and closes it from the panel', () => {
    render(<NotificationBell />)

    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }))
    expect(screen.getByRole('dialog', { name: 'Notifications' })).toBeInTheDocument()

    const closeButton = screen.getByRole('button', { name: 'Close notifications' })
    expect(closeButton).toHaveClass('min-h-11', 'min-w-11')
    fireEvent.click(closeButton)
    expect(screen.queryByRole('dialog', { name: 'Notifications' })).not.toBeInTheDocument()
  })

  it('preserves unread/all filters and notification actions', async () => {
    mocks.notifications = [
      {
        id: 'unread-1',
        title: 'Unread notification',
        message: 'A new visitor arrived.',
        type: 'visitor',
        is_read: false,
        created_at: '2026-12-13T16:18:14.000Z',
        user_id: 'user-1',
        recipient_role: null,
        related_type: null,
        related_id: null,
      },
      {
        id: 'read-1',
        title: 'Read notification',
        message: 'An earlier visitor update.',
        type: 'visitor',
        is_read: true,
        created_at: '2026-12-12T16:18:14.000Z',
        user_id: 'user-1',
        recipient_role: null,
        related_type: null,
        related_id: null,
      },
    ]
    render(<NotificationBell />)
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }))

    expect(screen.getByText('Unread notification')).toBeInTheDocument()
    expect(screen.queryByText('Read notification')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'All' }))
    expect(screen.getByText('Read notification')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Unread/ }))
    expect(screen.queryByText('Read notification')).not.toBeInTheDocument()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Mark All Read' }))
      fireEvent.click(screen.getByRole('button', { name: 'Mark Read' }))
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
      fireEvent.click(screen.getByRole('button', { name: 'Clear Read' }))
    })

    expect(mocks.markAllAsRead).toHaveBeenCalledOnce()
    expect(mocks.markAsRead).toHaveBeenCalledWith('unread-1')
    expect(mocks.deleteNotification).toHaveBeenCalledWith('unread-1')
    expect(mocks.clearRead).toHaveBeenCalledOnce()
  })

  it('keeps the panel full-width on narrow screens and scrolls the notification list', () => {
    render(<NotificationBell />)
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }))

    const panel = screen.getByRole('dialog', { name: 'Notifications' })
    expect(panel).toHaveClass('w-full', 'max-w-md', 'overflow-hidden')
    expect(panel.querySelector('.min-h-0.flex-1.overflow-y-auto')).toBeInTheDocument()
  })
})
