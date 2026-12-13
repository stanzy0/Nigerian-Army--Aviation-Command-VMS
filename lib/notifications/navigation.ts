const DEFAULT_NOTIFICATION_RETURN_PATH = '/dashboard'
const NOTIFICATIONS_ORIGIN = 'https://naac-vms.invalid'

export function resolveNotificationReturnPath(returnTo: string | null): string {
  if (!returnTo || !returnTo.startsWith('/') || returnTo.startsWith('//') || returnTo.includes('\\')) {
    return DEFAULT_NOTIFICATION_RETURN_PATH
  }

  try {
    const target = new URL(returnTo, NOTIFICATIONS_ORIGIN)
    if (
      target.origin !== NOTIFICATIONS_ORIGIN ||
      target.pathname === '/notifications' ||
      target.pathname.startsWith('/notifications/')
    ) {
      return DEFAULT_NOTIFICATION_RETURN_PATH
    }

    return `${target.pathname}${target.search}${target.hash}`
  } catch {
    return DEFAULT_NOTIFICATION_RETURN_PATH
  }
}

export function buildNotificationsHref(returnTo: string): string {
  const safeReturnPath = resolveNotificationReturnPath(returnTo)
  return `/notifications?returnTo=${encodeURIComponent(safeReturnPath)}`
}

export function getCurrentRouteForNotificationReturn(): string {
  if (typeof window === 'undefined') return DEFAULT_NOTIFICATION_RETURN_PATH
  return `${window.location.pathname}${window.location.search}${window.location.hash}`
}
