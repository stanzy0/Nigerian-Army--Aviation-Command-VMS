'use client'

// From Uiverse.io by NouvelleTechno - https://uiverse.io/NouvelleTechno/bright-cow-83
// MIT License, Copyright (c) NouvelleTechno (Benoit Gambier)

// Adapted to the NA AVN VMS codebase:
// - Class names scoped with the `naac-status-btn-` prefix to avoid collisions.
// - Colours adapted to the project's forest-green / gold palette:
//     * Accept / Approve: forest green (#176B35) -> white on hover
//     * Decline / Reject: red (#EF4444) -> white on hover
//     * Pending: gold (#F59E0B) -> white on hover
// - Converted to a React client component with scoped CSS.
// - Accepts a `variant` ("accept" | "decline" | "pending").

export function NaacStatusButton({
  variant = 'accept',
  children,
  className,
  onClick,
  disabled = false,
}: {
  variant?: 'accept' | 'decline' | 'pending'
  children?: React.ReactNode
  className?: string
  onClick?: () => void
  disabled?: boolean
}) {
  const variantConfig = {
    accept: { text: '#176B35', hoverBg: '#176B35' },
    decline: { text: '#EF4444', hoverBg: '#EF4444' },
    pending: { text: '#F59E0B', hoverBg: '#F59E0B' },
  }[variant]

  return (
    <>
      <style>
        {`
          .naac-status-btn {
            color: white;
            border: none;
            background: none;
            padding: 20px;
            border-radius: 15px;
            cursor: pointer;
            font-size: 1.2em;
            font-weight: bold;
            transition: all 0.2s;
          }
          .naac-status-btn:disabled {
            cursor: not-allowed;
            opacity: 0.6;
          }
          .naac-status-btn-${variant} {
            color: ${variantConfig.text};
            box-shadow:
              4px 4px 8px 0px rgb(124, 134, 125),
              inset -8px -8px 16px 0px rgba(117, 133, 117, 0.7),
              inset 0px 14px 28px 0px hsl(120deg 20% 95%);
          }
          .naac-status-btn-${variant}:hover:not(:disabled) {
            color: white;
            background-color: ${variantConfig.hoverBg};
            box-shadow:
              4px 4px 8px 0px rgb(124, 134, 125),
              inset -8px -8px 16px 0px rgba(134, 124, 124, 0.7),
              inset 0px 14px 28px 0px hsl(120deg 20% 95%);
          }
          ${className ? `.${className.split(' ').join('.')}` : ''}
        `}
      </style>
      <button
        className={`naac-status-btn naac-status-btn-${variant} ${className ?? ''}`}
        onClick={onClick}
        disabled={disabled}
      >
        {children}
      </button>
    </>
  )
}
