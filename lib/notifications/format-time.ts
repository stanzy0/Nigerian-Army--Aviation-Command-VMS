export function formatNotificationTime(
  dateValue: string | null | undefined,
  style: 'compact' | 'long' = 'long',
  now: Date = new Date()
): string {
  if (!dateValue) return '—'

  const date = new Date(dateValue)
  if (Number.isNaN(date.getTime())) return '—'

  const elapsedMs = now.getTime() - date.getTime()
  if (elapsedMs < 60_000) return 'Just now'

  const minutes = Math.floor(elapsedMs / 60_000)
  if (minutes < 60) {
    return style === 'compact' ? `${minutes}m ago` : `${minutes} minutes ago`
  }

  const hours = Math.floor(elapsedMs / 3_600_000)
  if (hours < 24) {
    return style === 'compact' ? `${hours}h ago` : `${hours} hours ago`
  }

  const days = Math.floor(elapsedMs / 86_400_000)
  if (days < 7) {
    return style === 'compact' ? `${days}d ago` : `${days} days ago`
  }

  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date)
}
