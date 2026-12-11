'use client'

import Image from 'next/image'
import { Building2, Cake } from 'lucide-react'

interface BirthdayCardProps {
  full_name: string
  department: string
  photo_url: string | null
  variant: 'feature' | 'portrait'
  greeting?: string
  compact?: boolean
  narrow?: boolean
}

const INITIAL_TILE_COLORS = [
  'bg-[#315E42]',
  'bg-[#445C38]',
  'bg-[#556B2F]',
  'bg-[#80652C]',
] as const

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const first = parts[0] ?? ''
  const last = parts.length > 1 ? parts[parts.length - 1] : ''
  return `${first[0] ?? ''}${last[0] ?? ''}`.toUpperCase() || '?'
}

function getTileColor(name: string): string {
  const hash = Array.from(name).reduce((total, character) => total + character.charCodeAt(0), 0)
  return INITIAL_TILE_COLORS[hash % INITIAL_TILE_COLORS.length]
}

function BirthdayPhoto({
  fullName,
  photoUrl,
  className,
  showTag,
  compact = false,
}: {
  fullName: string
  photoUrl: string | null
  className: string
  showTag: boolean
  compact?: boolean
}) {
  return (
    <div className={`relative isolate overflow-hidden ${className} ${!photoUrl ? getTileColor(fullName) : 'bg-[#244832]'}`}>
      {photoUrl ? (
        <Image
          src={photoUrl}
          alt={`${fullName} profile photo`}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 40vw, 320px"
          className="object-cover"
          unoptimized
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={`${compact ? 'text-sm leading-none sm:text-5xl' : 'text-4xl sm:text-6xl'} font-bold tracking-wide text-white`} aria-hidden="true">
            {getInitials(fullName)}
          </span>
          <span className="sr-only">Initials {getInitials(fullName)}</span>
        </div>
      )}
      {photoUrl && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#12361f]/85 to-transparent"
          aria-hidden="true"
        />
      )}
      {showTag && (
        <div className={`absolute inline-flex items-center gap-1 rounded-full border border-white/80 bg-white font-semibold text-[#9A7626] shadow-sm ${compact ? 'left-0 top-0 gap-0.5 px-1 py-0 text-[7px] leading-3 sm:left-3 sm:top-3 sm:gap-1 sm:px-2.5 sm:py-1 sm:text-xs' : 'left-2 top-2 px-2.5 py-1 text-[10px] sm:left-3 sm:top-3 sm:text-xs'}`}>
          <Cake className={`shrink-0 ${compact ? 'h-2 w-2 sm:h-3 sm:w-3' : 'h-3 w-3'}`} aria-hidden="true" />
          Happy birthday
        </div>
      )}
    </div>
  )
}

export function BirthdayCard({
  full_name,
  department,
  photo_url,
  variant,
  greeting,
  compact = false,
  narrow = false,
}: BirthdayCardProps) {
  if (variant === 'feature') {
    return (
      <article className="relative flex h-full max-h-[460px] min-h-0 w-full max-w-[780px] animate-vms-fade-in-up overflow-hidden rounded-[20px] border border-[#dfe3da] bg-white shadow-[0_12px_34px_rgba(18,54,31,0.12)]">
        <BirthdayPhoto
          fullName={full_name}
          photoUrl={photo_url}
          className="h-full w-[40%] shrink-0"
          showTag={false}
        />
        <div className="relative flex min-w-0 flex-1 flex-col justify-center gap-2.5 overflow-hidden p-3 sm:gap-4 sm:p-7">
          <div className="absolute inset-y-0 left-0 w-1 bg-[#b08a2e]" aria-hidden="true" />
          <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#e7dfc9] bg-[#fffdf8] px-3 py-1.5 text-[11px] font-semibold text-[#9A7626] sm:text-xs">
            <Cake className="h-3.5 w-3.5" aria-hidden="true" />
            Happy birthday
          </div>
          <h3 className="break-words text-2xl font-bold leading-tight text-[#12361f] sm:text-[40px]">
            {full_name}
          </h3>
          <div className="flex items-center gap-2 text-sm text-[#697768] sm:text-lg">
            <Building2 className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" aria-hidden="true" />
            <span className="break-words">{department}</span>
          </div>
          {greeting && (
            <p className="text-xs leading-relaxed text-[#526254] sm:text-base">
              {greeting}
            </p>
          )}
        </div>
      </article>
    )
  }

  return (
    <article className={`flex h-full min-h-0 w-full flex-col overflow-hidden rounded-[20px] border border-[#dfe3da] bg-white shadow-[0_8px_24px_rgba(18,54,31,0.1)] ${narrow ? 'max-w-[260px]' : 'max-w-[340px]'}`}>
      <BirthdayPhoto
        fullName={full_name}
        photoUrl={photo_url}
        className="min-h-0 flex-1"
        showTag
        compact={compact}
      />
      <div className={`shrink-0 ${compact ? 'px-2 py-1' : 'px-3 py-2.5 sm:px-4'}`}>
      <h3 className={`break-words font-bold leading-tight text-[#12361f] ${compact ? 'line-clamp-1 text-[11px] sm:text-sm' : 'line-clamp-2 text-sm sm:text-base'}`}>
          {full_name}
        </h3>
      <div className={`flex items-center gap-1.5 text-[#697768] ${compact ? 'mt-0.5 text-[9px] leading-3 sm:text-xs' : 'mt-1 text-xs sm:text-sm'}`}>
        <Building2 className={`shrink-0 ${compact ? 'h-3 w-3' : 'h-3.5 w-3.5'}`} aria-hidden="true" />
          <span className="line-clamp-1 break-words">{department}</span>
        </div>
      <div className={`${compact ? 'mt-1' : 'mt-2'} h-1 w-full rounded-full bg-[#b08a2e]`} aria-hidden="true" />
      </div>
    </article>
  )
}
