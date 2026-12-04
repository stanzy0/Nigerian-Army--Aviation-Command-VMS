// From Uiverse.io by dovatgabriel - https://uiverse.io/dovatgabriel/jolly-kangaroo-36
// MIT License, Copyright (c) dovatgabriel (Gabriel)
'use client'

export function NaacLoader() {
  return (
    <>
      <div className="naac-newtons-cradle" role="status" aria-label="Signing in">
        <div className="naac-newtons-cradle__dot" />
        <div className="naac-newtons-cradle__dot" />
        <div className="naac-newtons-cradle__dot" />
        <div className="naac-newtons-cradle__dot" />
      </div>
      <style>
        {`
          .naac-newtons-cradle {
            --naac-cradle-size: 50px;
            --naac-cradle-speed: 1.2s;
            --naac-cradle-color: var(--branding-accent, #c8a646);
            position: relative;
            display: flex;
            align-items: center;
            justify-content: center;
            width: var(--naac-cradle-size);
            height: var(--naac-cradle-size);
            margin-inline: auto;
          }

          .naac-newtons-cradle__dot {
            position: relative;
            display: flex;
            align-items: center;
            width: 25%;
            height: 100%;
            transform-origin: center top;
          }

          .naac-newtons-cradle__dot::after {
            content: '';
            display: block;
            width: 100%;
            height: 25%;
            border-radius: 50%;
            background-color: var(--naac-cradle-color);
          }

          .naac-newtons-cradle__dot:first-child {
            animation: naac-newtons-swing var(--naac-cradle-speed) linear infinite;
          }

          .naac-newtons-cradle__dot:last-child {
            animation: naac-newtons-swing2 var(--naac-cradle-speed) linear infinite;
          }

          @keyframes naac-newtons-swing {
            0% {
              transform: rotate(0deg);
              animation-timing-function: ease-out;
            }

            25% {
              transform: rotate(70deg);
              animation-timing-function: ease-in;
            }

            50% {
              transform: rotate(0deg);
              animation-timing-function: linear;
            }
          }

          @keyframes naac-newtons-swing2 {
            0% {
              transform: rotate(0deg);
              animation-timing-function: linear;
            }

            50% {
              transform: rotate(0deg);
              animation-timing-function: ease-out;
            }

            75% {
              transform: rotate(-70deg);
              animation-timing-function: ease-in;
            }
          }

          @media (prefers-reduced-motion: reduce) {
            .naac-newtons-cradle__dot:first-child,
            .naac-newtons-cradle__dot:last-child {
              animation: none;
            }
          }
        `}
      </style>
    </>
  )
}
