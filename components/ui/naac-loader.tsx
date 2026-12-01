'use client'

// From Uiverse.io by anand_4957 - https://uiverse.io/anand_4957/moody-ladybug-99
// MIT License, Copyright (c) anand_4957 (Anand Kotadiya)

// Adapted to the NA AVN VMS codebase:
// - Class names scoped with the `naac-loader-` prefix to avoid collisions.
// - Colours adapted from #000 to the project's gold accent (#F59E0B) so the
//   loader stays visible on the dark login background.
// - Converted to a React client component with scoped CSS.

export function NaacLoader() {
  return (
    <>
      <style>
        {`
          .naac-loader {
            position: absolute;
            top: 50%;
            margin-left: -50px;
            left: 50%;
            animation: naac-loader-speeder 0.4s linear infinite;
          }
          .naac-loader > .naac-loader-lights {
            height: 5px;
            width: 35px;
            background: #f59e0b;
            position: absolute;
            top: -19px;
            left: 60px;
            border-radius: 2px 10px 1px 0;
          }
          .naac-loader-base span {
            position: absolute;
            width: 0;
            height: 0;
            border-top: 6px solid transparent;
            border-right: 100px solid #f59e0b;
            border-bottom: 6px solid transparent;
          }
          .naac-loader-base span:before {
            content: "";
            height: 22px;
            width: 22px;
            border-radius: 50%;
            background: #f59e0b;
            position: absolute;
            right: -110px;
            top: -16px;
          }
          .naac-loader-base span:after {
            content: "";
            position: absolute;
            width: 0;
            height: 0;
            border-top: 0 solid transparent;
            border-right: 55px solid #f59e0b;
            border-bottom: 16px solid transparent;
            top: -16px;
            right: -98px;
          }
          .naac-loader-face {
            position: absolute;
            height: 12px;
            width: 20px;
            background: #f59e0b;
            border-radius: 20px 20px 0 0;
            transform: rotate(-40deg);
            right: -125px;
            top: -15px;
          }
          .naac-loader-face:after {
            content: "";
            height: 12px;
            width: 12px;
            background: #f59e0b;
            right: 4px;
            top: 7px;
            position: absolute;
            transform: rotate(40deg);
            transform-origin: 50% 50%;
            border-radius: 0 0 0 2px;
          }
          .naac-loader-lights > span:nth-child(1),
          .naac-loader-lights > span:nth-child(2),
          .naac-loader-lights > span:nth-child(3),
          .naac-loader-lights > span:nth-child(4) {
            width: 30px;
            height: 1px;
            background: #f59e0b;
            position: absolute;
            animation: naac-loader-fazer1 0.2s linear infinite;
          }
          .naac-loader-lights > span:nth-child(2) {
            top: 3px;
            animation: naac-loader-fazer2 0.4s linear infinite;
          }
          .naac-loader-lights > span:nth-child(3) {
            top: 1px;
            animation: naac-loader-fazer3 0.4s linear infinite;
            animation-delay: -1s;
          }
          .naac-loader-lights > span:nth-child(4) {
            top: 4px;
            animation: naac-loader-fazer4 1s linear infinite;
            animation-delay: -1s;
          }
          @keyframes naac-loader-fazer1 {
            0% {
              left: 0;
            }
            100% {
              left: -80px;
              opacity: 0;
            }
          }
          @keyframes naac-loader-fazer2 {
            0% {
              left: 0;
            }
            100% {
              left: -100px;
              opacity: 0;
            }
          }
          @keyframes naac-loader-fazer3 {
            0% {
              left: 0;
            }
            100% {
              left: -50px;
              opacity: 0;
            }
          }
          @keyframes naac-loader-fazer4 {
            0% {
              left: 0;
            }
            100% {
              left: -150px;
              opacity: 0;
            }
          }
          @keyframes naac-loader-speeder {
            0% {
              transform: translate(2px, 1px) rotate(0deg);
            }
            10% {
              transform: translate(-1px, -3px) rotate(-1deg);
            }
            20% {
              transform: translate(-2px, 0px) rotate(1deg);
            }
            30% {
              transform: translate(1px, 2px) rotate(0deg);
            }
            40% {
              transform: translate(1px, -1px) rotate(1deg);
            }
            50% {
              transform: translate(-1px, 3px) rotate(-1deg);
            }
            60% {
              transform: translate(-1px, 1px) rotate(0deg);
            }
            70% {
              transform: translate(3px, 1px) rotate(-1deg);
            }
            80% {
              transform: translate(-2px, -1px) rotate(1deg);
            }
            90% {
              transform: translate(2px, 1px) rotate(0deg);
            }
            100% {
              transform: translate(1px, -2px) rotate(-1deg);
            }
          }
          .naac-loader-longfazers {
            position: absolute;
            width: 100%;
            height: 100%;
          }
          .naac-loader-longfazers > span {
            position: absolute;
            height: 2px;
            width: 20%;
            background: #f59e0b;
          }
          .naac-loader-longfazers > span:nth-child(1) {
            top: 20%;
            animation: naac-loader-lf 0.6s linear infinite;
            animation-delay: -5s;
          }
          .naac-loader-longfazers > span:nth-child(2) {
            top: 40%;
            animation: naac-loader-lf2 0.8s linear infinite;
            animation-delay: -1s;
          }
          .naac-loader-longfazers > span:nth-child(3) {
            top: 60%;
            animation: naac-loader-lf3 0.6s linear infinite;
          }
          .naac-loader-longfazers > span:nth-child(4) {
            top: 80%;
            animation: naac-loader-lf4 0.5s linear infinite;
            animation-delay: -3s;
          }
          @keyframes naac-loader-lf {
            0% {
              left: 200%;
            }
            100% {
              left: -200%;
              opacity: 0;
            }
          }
          @keyframes naac-loader-lf2 {
            0% {
              left: 200%;
            }
            100% {
              left: -200%;
              opacity: 0;
            }
          }
          @keyframes naac-loader-lf3 {
            0% {
              left: 200%;
            }
            100% {
              left: -100%;
              opacity: 0;
            }
          }
          @keyframes naac-loader-lf4 {
            0% {
              left: 200%;
            }
            100% {
              left: -100%;
              opacity: 0;
            }
          }
        `}
      </style>
      <div className="naac-loader">
        <span className="naac-loader-lights">
          <span></span>
          <span></span>
          <span></span>
          <span></span>
        </span>
        <div className="naac-loader-base">
          <span></span>
          <div className="naac-loader-face"></div>
        </div>
      </div>
      <div className="naac-loader-longfazers">
        <span></span>
        <span></span>
        <span></span>
        <span></span>
      </div>
    </>
  )
}
