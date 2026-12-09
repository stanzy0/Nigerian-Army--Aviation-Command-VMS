import { NaacLoader } from '@/components/ui/naac-loader'

export default function Loading() {
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-[#F5F7F2] px-4"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#E6E8DE] bg-white px-8 py-6 text-center shadow-sm">
        <NaacLoader label="Loading page" />
        <div>
          <p className="text-sm font-semibold text-[#0B3D20]">NA AVN VMS</p>
          <p className="mt-1 text-xs text-[#6B705A]">Loading page...</p>
        </div>
      </div>
    </main>
  )
}
