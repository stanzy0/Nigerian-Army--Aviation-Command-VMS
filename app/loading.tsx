export default function Loading() {
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-[#F5F7F2] px-4"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-4 rounded-2xl border border-[#E6E8DE] bg-white px-6 py-5 shadow-sm">
        <div
          aria-hidden="true"
          className="h-10 w-10 animate-spin rounded-full border-[3px] border-[#E6E8DE] border-r-[#C8A646] border-t-[#0B3D20]"
        />
        <div>
          <p className="text-sm font-semibold text-[#0B3D20]">NA AVN VMS</p>
          <p className="mt-1 text-xs text-[#6B705A]">Loading page...</p>
        </div>
      </div>
    </main>
  )
}
