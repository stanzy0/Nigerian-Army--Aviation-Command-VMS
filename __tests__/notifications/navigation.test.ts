import { describe, expect, it } from 'vitest'
import {
  buildNotificationsHref,
  resolveNotificationReturnPath,
} from '@/lib/notifications/navigation'

describe('notification return navigation', () => {
  it('encodes an internal return route including its query and hash', () => {
    expect(buildNotificationsHref('/pa-ci?range=7days#recent-notifications')).toBe(
      '/notifications?returnTo=%2Fpa-ci%3Frange%3D7days%23recent-notifications'
    )
  })

  it('uses the dashboard as the fallback for absent or unsafe destinations', () => {
    expect(resolveNotificationReturnPath(null)).toBe('/dashboard')
    expect(resolveNotificationReturnPath('//example.com')).toBe('/dashboard')
    expect(resolveNotificationReturnPath('https://example.com')).toBe('/dashboard')
    expect(resolveNotificationReturnPath('/notifications?returnTo=/')).toBe('/dashboard')
  })

  it('preserves valid internal return routes', () => {
    expect(resolveNotificationReturnPath('/security?tab=activity#today')).toBe(
      '/security?tab=activity#today'
    )
  })
})
