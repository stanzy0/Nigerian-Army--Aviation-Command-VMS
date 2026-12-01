'use client'

// From Uiverse.io by Lanicet - https://uiverse.io/Lanicet/fluffy-otter-43
// MIT License, Copyright (c) Lanicet (Anicet Fosso)

// Adapted to the NA AVN VMS codebase:
// - Class names scoped with the `naac-progress-` prefix to avoid collisions.
// - Colours adapted from #00D100/#F4F4F4 to the project's forest-green palette
//   (#176B35 highlight green on a light neutral background) so the bar fits the
//   approved visual identity.
// - Converted to a React client component with scoped CSS.
// - Accepts an optional `progress` (0-100). When provided, the bar width is set
//   statically; when omitted, the bar runs the original CSS keyframe animation.

export function NaacProgressBar({
  progress,
  className,
}: {
  progress?: number
  className?: string
}) {
  const width = progress != null ? `${Math.min(100, Math.max(0, progress))}%` : '100%'
  const animate = progress == null

  return (
    <>
      <style>
        {`
          .naac-progress-container {
            width: 100%;
            max-width: 200px;
            background: #f3f4f6;
            box-shadow:
              inset -1px 1px 2px rgba(200, 200, 200, 0.2),
              inset 1px -1px 2px rgba(200, 200, 200, 0.2),
              inset -1px -1px 2px rgba(255, 255, 255, 0.9),
              inset 1px 1px 3px rgba(200, 200, 200, 0.9);
            border-radius: 28px;
            overflow: hidden;
          }
          .naac-progress-bar {
            width: ${width};
            height: 30px;
            background: rgba(23, 107, 53, 0.35);
            border-radius: 28px;
            text-align: center;
            line-height: 30px;
            color: #ffffff;
            transition: width 0.5s;
            ${animate ? 'animation: naac-progress-loading 10s ease infinite;' : ''}
          }
          @keyframes naac-progress-loading {
            0% {
              width: 0%;
            }
            10% {
              width: 10%;
            }
            50% {
              width: 40%;
            }
            60% {
              width: 60%;
            }
            100% {
              width: 100%;
            }
          }
        `}
      </style>
      <div
        className={`naac-progress-container ${className ?? ''}`}
        role="progressbar"
        aria-label="Submitting visitor registration"
        aria-valuenow={progress ?? undefined}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="naac-progress-bar" />
      </div>
    </>
  )
}
