import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import ImageWithFallback from '@/components/ui/ImageWithFallback'

interface RecoveryPageCardProps {
  icon: LucideIcon
  title: string
  description: string
  children: ReactNode
}

export default function RecoveryPageCard({
  icon: Icon,
  title,
  description,
  children,
}: RecoveryPageCardProps) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#F5F7F2] px-4 py-10 sm:px-6">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#0B3D20] via-[#C8A646] to-[#0B3D20]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-1/4 h-64 w-64 rounded-full bg-[#0B3D20]/5 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-1/4 h-64 w-64 rounded-full bg-[#C8A646]/10 blur-3xl"
      />

      <div className="relative w-full max-w-md">
        <section
          aria-labelledby="recovery-title"
          className="rounded-3xl border border-[#E2E8DE] bg-white p-6 shadow-[0_24px_70px_rgba(11,61,32,0.12)] sm:p-8"
        >
          <div className="flex items-center gap-3">
            <ImageWithFallback
              src="/images/army logo.png"
              alt="Nigerian Army Aviation Command logo"
              className="h-12 w-12 rounded-xl object-contain p-1"
            />
            <div>
              <p className="text-sm font-bold tracking-wide text-[#0B3D20]">NA AVN VMS</p>
              <p className="mt-0.5 text-xs text-[#64715F]">Nigerian Army Aviation Command</p>
            </div>
          </div>

          <div className="mt-8 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF2E8] text-[#0B3D20]">
            <Icon aria-hidden="true" className="h-6 w-6" />
          </div>

          <div className="mt-5">
            <h1 id="recovery-title" className="text-2xl font-bold tracking-tight text-[#17251A]">
              {title}
            </h1>
            <p className="mt-2 text-sm leading-6 text-[#58665A]">{description}</p>
          </div>

          <div className="mt-7">{children}</div>
        </section>

        <p className="mt-5 text-center text-xs text-[#64715F]">
          Secure account recovery · Nigerian Army Aviation Command
        </p>
      </div>
    </main>
  )
}
