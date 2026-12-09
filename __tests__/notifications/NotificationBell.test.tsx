import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import NotificationBell from '@/components/NotificationBell'

vi.mock('@/contexts/NotificationContext', () => ({
  useNotifications: () => ({
    notifications: [],
    unreadCount: 0,
    loading: false,
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
    deleteNotification: vi.fn(),
    clearRead: vi.fn(),
  }),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}))

describe('NotificationBell', () => {
  it('opens the notification panel when clicked and closes it from the panel', () => {
    render(<NotificationBell />)

    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }))
    expect(screen.getByRole('dialog', { name: 'Notifications' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Close notifications' }))
    expect(screen.queryByRole('dialog', { name: 'Notifications' })).not.toBeInTheDocument()
  })

  it('keeps the panel full-width on narrow screens and scrolls the notification list', () => {
    render(<NotificationBell />)
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }))

    const panel = screen.getByRole('dialog', { name: 'Notifications' })
    expect(panel).toHaveClass('w-full', 'max-w-md', 'overflow-hidden')
    expect(panel.querySelector('.min-h-0.flex-1.overflow-y-auto')).toBeInTheDocument()
  })
})
