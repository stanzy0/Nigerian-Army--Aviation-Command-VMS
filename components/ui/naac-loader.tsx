// From Uiverse.io by dovatgabriel - https://uiverse.io/dovatgabriel/jolly-kangaroo-36
// MIT License, Copyright (c) dovatgabriel (Gabriel)
'use client'

import type { CSSProperties } from 'react'

interface NaacLoaderProps {
  label?: string
  className?: string
}

type LoaderStyle = CSSProperties & { '--naac-cradle-size': string }

export function NaacLoader({ label = 'Loading', className = '' }: NaacLoaderProps) {
  const dimension = className.match(/(?:^|\s)(?:h|w)-(\d+(?:\.\d+)?)(?:\s|$)/)?.[1]
  const size = dimension ? `${Number(dimension) * 4}px` : '50px'
  const layoutClassName = className
    .replace(/(?:^|\s)(?:h|w)-\d+(?:\.\d+)?(?:\s|$)/g, ' ')
    .trim()

  return (
    <div
      className={`naac-newtons-cradle ${layoutClassName}`.trim()}
      role="status"
      aria-label={label}
      style={{ '--naac-cradle-size': size } as LoaderStyle}
    >
      <div className="naac-newtons-cradle__dot" />
      <div className="naac-newtons-cradle__dot" />
      <div className="naac-newtons-cradle__dot" />
      <div className="naac-newtons-cradle__dot" />
    </div>
  )
}
