import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { BirthdayCelebration } from '@/components/birthday/BirthdayCelebration'
import {
  BIRTHDAY_SUBTITLE_MESSAGES,
  SINGLE_BIRTHDAY_GREETINGS,
  getDailyBirthdaySubtitle,
  getDailySingleBirthdayGreeting,
  getDayOfYear,
} from '@/components/birthday/birthdayMessages'

interface BirthdayEmployee {
  id: string
  full_name: string
  department: string
  photo_url: string | null
}

class FakeAudio {
  static instances: FakeAudio[] = []
  volume = 1
  loop = false
  muted = false
  preload = ''
  paused = true
  play = vi.fn(() => Promise.resolve())
  pause = vi.fn()
  load = vi.fn()
  removeAttribute = vi.fn()
  private listeners: Record<string, Array<() => void>> = {}

  constructor() {
    FakeAudio.instances.push(this)
  }

  addEventListener = (type: string, callback: () => void) => {
    (this.listeners[type] ||= []).push(callback)
  }

  removeEventListener = (type: string, callback: () => void) => {
    this.listeners[type] = (this.listeners[type] || []).filter((listener) => listener !== callback)
  }
}

function createBirthdays(count: number): BirthdayEmployee[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `employee-${index + 1}`,
    full_name: index === 0 ? 'Jane Doe' : `Staff Member ${index + 1}`,
    department: index === 0 ? 'Headquarters' : `Department ${index + 1}`,
    photo_url: null,
  }))
}

function stubBirthdays(data: BirthdayEmployee[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data }),
    })
  )
}

describe('BirthdayCelebration', () => {
  beforeEach(() => {
    FakeAudio.instances = []
    vi.stubGlobal('Audio', FakeAudio as unknown as typeof Audio)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('keeps the existing music behavior and shows the one-person feature card', async () => {
    stubBirthdays(createBirthdays(1))

    const { unmount } = render(<BirthdayCelebration refreshIntervalMs={999999} />)

    await waitFor(() => expect(FakeAudio.instances.length).toBe(1))
    expect(screen.getByRole('heading', { name: 'Birthday greetings' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Jane Doe' })).toBeInTheDocument()
    expect(screen.getByText('1 birthday today')).toBeInTheDocument()
    expect(screen.getByText(getDailyBirthdaySubtitle(getDayOfYear()))).toBeInTheDocument()
    expect(screen.getByText(getDailySingleBirthdayGreeting(getDayOfYear()))).toBeInTheDocument()
    expect(screen.getByText('JD')).toBeInTheDocument()

    const audio = FakeAudio.instances[0]
    expect(audio.volume).toBe(0.5)
    expect(audio.loop).toBe(true)
    expect(audio.play).toHaveBeenCalledTimes(1)

    unmount()
    expect(audio.pause).toHaveBeenCalled()
    expect(audio.load).toHaveBeenCalled()
  })

  it.each([
    [2, 'lg:grid-cols-2'],
    [3, 'lg:grid-cols-3'],
    [5, 'lg:grid-cols-5'],
    [6, 'lg:grid-cols-3'],
    [7, 'lg:grid-cols-4'],
    [8, 'lg:grid-cols-4'],
    [9, 'lg:grid-cols-5'],
    [10, 'lg:grid-cols-5'],
    [11, 'lg:grid-cols-6'],
    [12, 'lg:grid-cols-6'],
  ])('renders %i celebrants in the specified portrait grid', async (count, columnsClass) => {
    stubBirthdays(createBirthdays(count))
    render(<BirthdayCelebration refreshIntervalMs={999999} />)

    const list = await screen.findByRole('list', { name: 'Birthday celebrants' })
    expect(list).toHaveClass(columnsClass)
    expect(screen.getAllByRole('listitem')).toHaveLength(count)
    expect(screen.getByText(`${count} birthdays today`)).toBeInTheDocument()
  })

  it('uses the Lagos calendar day for message rotation', () => {
    expect(getDayOfYear(new Date('2026-01-01T22:59:00Z'))).toBe(1)
    expect(getDayOfYear(new Date('2026-01-01T23:00:00Z'))).toBe(2)
    expect(BIRTHDAY_SUBTITLE_MESSAGES).toHaveLength(14)
    expect(SINGLE_BIRTHDAY_GREETINGS).toHaveLength(7)
  })

  it('rotates both message lists daily using their configured indexes', () => {
    for (let day = 1; day < 365; day += 1) {
      expect(getDailyBirthdaySubtitle(day)).not.toBe(getDailyBirthdaySubtitle(day + 1))
    }

    expect(getDailySingleBirthdayGreeting(10, 2)).toBe(SINGLE_BIRTHDAY_GREETINGS[5])
  })

  it('hides the section and does not create audio when there are no birthdays', async () => {
    stubBirthdays([])
    const { container } = render(<BirthdayCelebration refreshIntervalMs={999999} />)

    await waitFor(() => expect(FakeAudio.instances.length).toBe(0))
    expect(container.querySelector('#birthday-celebration')).toBeNull()
  })
})
