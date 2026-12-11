'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { Volume2, VolumeX, Play, Pause } from 'lucide-react'
import { BirthdayCard } from './BirthdayCard'
import {
  getDailyBirthdaySubtitle,
  getDailySingleBirthdayGreeting,
  getDayOfYear,
} from './birthdayMessages'

interface BirthdayEmployee {
  id: string
  full_name: string
  department: string
  photo_url: string | null
}

interface BirthdayCelebrationProps {
  refreshIntervalMs?: number
}

function getBirthdayGridColumns(count: number): string {
  if (count === 6) return 'lg:grid-cols-3'
  if (count === 7 || count === 8) return 'lg:grid-cols-4'
  if (count === 9 || count === 10) return 'lg:grid-cols-5'
  if (count >= 11) return 'lg:grid-cols-6'
  if (count === 5) return 'lg:grid-cols-5'
  if (count === 4) return 'lg:grid-cols-4'
  if (count === 3) return 'lg:grid-cols-3'
  return 'lg:grid-cols-2'
}

function isBirthdayEmployee(value: unknown): value is BirthdayEmployee {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'full_name' in value &&
    typeof value.full_name === 'string' &&
    'department' in value &&
    typeof value.department === 'string' &&
    'photo_url' in value &&
    (typeof value.photo_url === 'string' || value.photo_url === null)
  )
}

export function BirthdayCelebration({ refreshIntervalMs = 3600000 }: BirthdayCelebrationProps) {
  const [birthdays, setBirthdays] = useState<BirthdayEmployee[]>([])
  const [dayOfYear, setDayOfYear] = useState<number | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [autoplayBlocked, setAutoplayBlocked] = useState(false)
  const hasBirthdays = birthdays.length > 0

  const fetchBirthdays = useCallback(async () => {
    try {
      const res = await fetch('/api/employees/birthdays', {
        cache: 'no-store',
      })
      if (!res.ok) throw new Error('Failed to fetch birthdays')
      const json = await res.json()
      if (json.success && Array.isArray(json.data) && json.data.every(isBirthdayEmployee)) {
        return json.data
      } else {
        throw new Error(json.message || 'Invalid response')
      }
    } catch (err) {
      console.error('[BirthdayCelebration]', err)
      return null
    }
  }, [])

  useEffect(() => {
    let active = true
    const refresh = async () => {
      const data = await fetchBirthdays()
      if (!active || data === null) return

      setBirthdays(data)
      setDayOfYear(getDayOfYear())
      if (data.length === 0) {
        setIsPlaying(false)
        setIsMuted(false)
        setAutoplayBlocked(false)
      }
    }

    void refresh()
    const timer = setInterval(() => void refresh(), refreshIntervalMs)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [fetchBirthdays, refreshIntervalMs])

  // Keep one audio instance while at least one birthday is displayed.
  useEffect(() => {
    if (!hasBirthdays) return

    const audio = new Audio('/audio/birthday-song.mp3')
    audio.volume = 0.5
    audio.loop = true
    audio.preload = 'auto'
    audioRef.current = audio

    const onPlay = () => setIsPlaying(true)
    const onPause = () => setIsPlaying(false)
    const onEnded = () => setIsPlaying(false)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('ended', onEnded)

    const attempt = audio.play()
    if (attempt && typeof attempt.catch === 'function') {
      attempt
        .then(() => setAutoplayBlocked(false))
        .catch(() => {
          setIsPlaying(false)
          setAutoplayBlocked(true)
        })
    }

    return () => {
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('ended', onEnded)
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      audioRef.current = null
    }
  }, [hasBirthdays])

  const handleTogglePlay = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) {
      audio
        .play()
        .then(() => setAutoplayBlocked(false))
        .catch(() => setAutoplayBlocked(true))
    } else {
      audio.pause()
    }
  }, [])

  const handleToggleMute = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.muted = !audio.muted
    setIsMuted(audio.muted)
  }, [])

  if (!hasBirthdays) return null

  const count = birthdays.length
  const activeDayOfYear = dayOfYear ?? getDayOfYear()
  const subtitle = getDailyBirthdaySubtitle(activeDayOfYear)

  return (
    <section
      id="birthday-celebration"
      className="relative h-[100svh] overflow-hidden bg-[#f4f5f0]"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#b08a2e]/70 to-transparent" aria-hidden="true" />

      <div className="relative mx-auto flex h-full w-full max-w-6xl flex-col px-4 pb-3 pt-16 sm:px-6 sm:pb-4 sm:pt-16">
        <header className="flex shrink-0 flex-col gap-2.5 border-b border-[#dfe3da] pb-3 sm:flex-row sm:items-end sm:justify-between sm:gap-5 sm:pb-4">
          <div className="min-w-0 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#dfe3da] bg-white px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#31563C] sm:text-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-[#b08a2e]" aria-hidden="true" />
              Celebrating our personnel
            </div>
            <h2 className="mt-1.5 text-[1.65rem] font-bold leading-tight tracking-tight text-[#12361f] sm:text-4xl">
              Birthday greetings
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-snug text-[#526254] sm:text-sm">
              {subtitle}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:pb-1">
            <span className="mr-1 text-xs font-medium text-[#526254] sm:text-sm">Birthday music</span>
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Pause birthday song' : 'Play birthday song'}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#dfe3da] bg-white px-3 text-xs font-semibold text-[#12361f] transition-colors hover:border-[#b08a2e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b08a2e] focus-visible:ring-offset-2"
            >
              {isPlaying ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
              <span>{isPlaying ? 'Pause' : autoplayBlocked ? 'Play song' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted ? 'Unmute birthday song' : 'Mute birthday song'}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[#dfe3da] bg-white text-[#12361f] transition-colors hover:border-[#b08a2e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b08a2e] focus-visible:ring-offset-2"
            >
              {isMuted ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </header>

        <div className="mt-2 flex shrink-0 items-center justify-between text-xs font-semibold text-[#31563c] sm:mt-3 sm:text-sm">
          <p aria-live="polite">
            {count} {count === 1 ? 'birthday' : 'birthdays'} today
          </p>
          <span className="h-px flex-1 bg-[#dfe3da] mx-3" aria-hidden="true" />
        </div>

        {count === 1 ? (
          <div className="flex min-h-0 flex-1 items-center justify-center py-2">
            <BirthdayCard
              full_name={birthdays[0].full_name}
              department={birthdays[0].department || '—'}
              photo_url={birthdays[0].photo_url}
              variant="feature"
              greeting={getDailySingleBirthdayGreeting(activeDayOfYear)}
            />
          </div>
        ) : (
          <div
            className={`mt-2 grid min-h-0 flex-1 auto-rows-fr grid-cols-2 justify-items-center gap-3 sm:mt-3 sm:gap-3.5 ${getBirthdayGridColumns(count)}`}
            role="list"
            aria-label="Birthday celebrants"
            data-birthday-count={count}
          >
            {birthdays.map((employee, index) => (
              <div
                key={employee.id}
                role="listitem"
                className="flex min-h-0 w-full justify-center animate-vms-fade-in-up"
                style={{ animationDelay: `${index * 70}ms` }}
              >
                <BirthdayCard
                  full_name={employee.full_name}
                  department={employee.department || '—'}
                  photo_url={employee.photo_url}
                  variant="portrait"
                  compact={count >= 6}
                  narrow={count >= 4}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
