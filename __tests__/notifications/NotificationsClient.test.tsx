import { fireEvent, render, screen } from '@testing-library/react'
import type { AnchorHTMLAttributes } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import NotificationsClient from '@/app/notifications/NotificationsClient'

const mocks = vi.hoisted(() => ({
  search: vi.fn(),
  markAsRead: vi.fn(),
  markAllAsRead: vi.fn(),
  deleteNotification: vi.fn(),
  clearRead: vi.fn(),
  refresh: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useSearchParams: () => mocks.search(),
}))

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string
    replace?: boolean
  }) => {
    delete props.replace
    return <a href={href} {...props}>{children}</a>
  },
}))

vi.mock('@/contexts/NotificationContext', () => ({
  useNotifications: () => ({
    notifications: [{
      id: 'notification-1',
      user_id: 'user-1',
      recipient_role: null,
      title: 'Visitor checked in',
      message: 'A visitor checked in.',
      type: 'visitor',
      related_type: 'visit',
      related_id: 'visit-1',
      is_read: false,
      created_at: '2026-12-13T16:18:14.000Z',
    }],
    loading: false,
    refresh: mocks.refresh,
    markAsRead: mocks.markAsRead,
    markAllAsRead: mocks.markAllAsRead,
    deleteNotification: mocks.deleteNotification,
    clearRead: mocks.clearRead,
  }),
}))

describe('NotificationsClient navigation and actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.search.mockReturnValue(new URLSearchParams(
      'returnTo=%2Fpa-director%3Frange%3D7days%23recent-notifications'
    ))
  })

  it('shows a prominent back link to the originating route', () => {
    render(<NotificationsClient />)

    const backLink = screen.getByRole('link', { name: 'Back' })
    expect(backLink).toHaveAttribute(
      'href',
      '/pa-director?range=7days#recent-notifications'
    )
    expect(backLink).toHaveClass('min-h-11')
  })

  it('keeps the existing notification actions available', () => {
    render(<NotificationsClient />)

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    fireEvent.click(screen.getByRole('button', { name: 'Mark All Read' }))
    fireEvent.click(screen.getByRole('button', { name: 'Clear Read' }))
    fireEvent.click(screen.getByRole('button', { name: 'Mark Read' }))
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))

    expect(mocks.refresh).toHaveBeenCalledOnce()
    expect(mocks.markAllAsRead).toHaveBeenCalledOnce()
    expect(mocks.clearRead).toHaveBeenCalledOnce()
    expect(mocks.markAsRead).toHaveBeenCalledWith('notification-1')
    expect(mocks.deleteNotification).toHaveBeenCalledWith('notification-1')
  })
})
