export function getGreeting(): string {
  const lagosHour = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Lagos',
    hour12: false,
    hour: 'numeric',
  }).format(new Date())

  const hour = Number(lagosHour)

  if (hour >= 5 && hour < 12) {
    return 'Good morning'
  }
  if (hour >= 12 && hour < 16) {
    return 'Good afternoon'
  }
  return 'Good evening'
}
