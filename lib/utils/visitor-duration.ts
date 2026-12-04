export const VISIT_DURATION_OPTIONS = Array.from({ length: 48 }, (_, index) => (index + 1) * 30)

export function formatVisitDuration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60

  if (hours === 0) return `${remainingMinutes} mins`
  if (remainingMinutes === 0) return `${hours} ${hours === 1 ? 'hr' : 'hrs'}`

  return `${hours} hr ${remainingMinutes} mins`
}
