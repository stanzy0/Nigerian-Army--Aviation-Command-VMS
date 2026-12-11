export const BIRTHDAY_SUBTITLE_MESSAGES = [
  'Today, we recognise and celebrate the members of our command marking another year.',
  'The command honours the officers and staff celebrating another year of life and service.',
  'Happy birthday to our colleagues. Thank you for your dedication to the command.',
  'Another year, another milestone. Join us in celebrating the people who keep our command strong.',
  'We salute our personnel on their birthday and thank them for their service.',
  'Wishing good health and happiness to the members of our command celebrating today.',
  'Today we celebrate the people behind our work. Happy birthday to you all.',
  'Our command is stronger because of you. Happy birthday and best wishes for the year ahead.',
  'To our colleagues celebrating today, we wish you joy, good health and continued success.',
  'A special day for special people. Happy birthday from all of us.',
  'We are proud to serve alongside you. Warm birthday wishes to our personnel today.',
  'Congratulations on another year. May it bring you peace, progress and good health.',
  'Birthdays remind us to appreciate one another. Happy birthday to our team members today.',
  'Thank you for your commitment and hard work. We wish you a wonderful birthday.',
] as const

export const SINGLE_BIRTHDAY_GREETINGS = [
  'Wishing you good health and another year of dedicated service.',
  'Thank you for everything you do for the command. Enjoy your day.',
  'May this new year bring you peace, progress and success.',
  'The whole command wishes you a happy and blessed birthday.',
  'We are proud to have you on the team. Happy birthday.',
  'Best wishes for good health and happiness in the year ahead.',
  'Your commitment does not go unnoticed. Have a wonderful birthday.',
] as const

export function getDayOfYear(date: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(date)
  const year = Number(parts.find((part) => part.type === 'year')?.value)
  const month = Number(parts.find((part) => part.type === 'month')?.value)
  const day = Number(parts.find((part) => part.type === 'day')?.value)

  if (!year || !month || !day) {
    throw new RangeError('Unable to determine the current day in Africa/Lagos')
  }

  const startOfYear = Date.UTC(year, 0, 1)
  const currentDay = Date.UTC(year, month - 1, day)
  return Math.floor((currentDay - startOfYear) / 86_400_000) + 1
}

export function getDailyBirthdaySubtitle(dayOfYear: number): string {
  return BIRTHDAY_SUBTITLE_MESSAGES[dayOfYear % BIRTHDAY_SUBTITLE_MESSAGES.length]
}

export function getDailySingleBirthdayGreeting(dayOfYear: number, personIndex = 0): string {
  return SINGLE_BIRTHDAY_GREETINGS[
    (dayOfYear + personIndex) % SINGLE_BIRTHDAY_GREETINGS.length
  ]
}
