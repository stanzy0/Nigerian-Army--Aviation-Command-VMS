import { describe, expect, it } from 'vitest'
import { formatNotificationTime } from '@/lib/notifications/format-time'

const now = new Date('2026-12-13T16:18:14.000Z')

describe('formatNotificationTime', () => {
  it('uses day units for notifications older than a day', () => {
    const timestamp = '2026-12-10T12:18:14.000Z'

    expect(formatNotificationTime(timestamp, 'compact', now)).toBe('3d ago')
    expect(formatNotificationTime(timestamp, 'long', now)).toBe('3 days ago')
  })

  it('keeps hour units for notifications less than a day old', () => {
    const timestamp = '2026-12-13T09:18:14.000Z'

    expect(formatNotificationTime(timestamp, 'compact', now)).toBe('7h ago')
    expect(formatNotificationTime(timestamp, 'long', now)).toBe('7 hours ago')
  })

  it('uses the calendar date for notifications at least a week old', () => {
    const timestamp = '2026-12-06T11:51:38.000Z'
    const expected = new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(timestamp))

    expect(formatNotificationTime(timestamp, 'compact', now)).toBe(expected)
  })

  it('returns a placeholder for missing or invalid timestamps', () => {
    expect(formatNotificationTime(null, 'compact', now)).toBe('—')
    expect(formatNotificationTime('not-a-timestamp', 'long', now)).toBe('—')
  })
})
