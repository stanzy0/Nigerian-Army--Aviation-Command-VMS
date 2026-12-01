'use client'

import { useState, useEffect } from 'react'
import ImageWithFallback from '@/components/ui/ImageWithFallback'
import Link from 'next/link'
import { Menu, X } from 'lucide-react'

const NAV_LINKS = [
  { href: '#home', label: 'Home' },
  { href: '#about', label: 'About Us' },
  { href: '#features', label: 'Features' },
  { href: '#how-it-works', label: 'How It Works' },
  { href: '#contact', label: 'Contact' },
]

export default function MilitaryHeader() {
  const [branding, setBranding] = useState<{
    logo_url: string | null
    department_logo_url: string | null
    primary_color: string
    secondary_color: string
    accent_color: string
    college_name: string
  } | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetch('/api/branding')
      .then(res => res.ok ? res.json() : { data: null })
      .then(json => {
        if (cancelled || !json?.data) return
        setBranding({
          logo_url: json.data.logo_url,
          department_logo_url: json.data.department_logo_url,
          primary_color: json.data.primary_color || '#0B3D20',
          secondary_color: json.data.secondary_color || '#556B2F',
          accent_color: json.data.accent_color || '#F59E0B',
          college_name: json.data.college_name || 'Nigerian Army Aviation Command',
        })
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  const institutionLogo = branding?.logo_url || '/images/afcsc-logo.png'

  return (
    <header className="sticky top-0 z-50 border-b border-[rgba(85,107,47,0.15)] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-6 h-16">
          <Link
            href="/"
            className="flex items-center gap-3 min-w-0 transition-opacity duration-200 hover:opacity-85 focus:outline-none focus:ring-2 focus:ring-[#F59E0B]/60 rounded"
            aria-label="NA AVN VMS - Go to homepage"
            title="Go to homepage"
          >
            <ImageWithFallback
              src={institutionLogo}
              alt="NA AVN VMS Logo"
              className="h-9 w-9 object-contain flex-shrink-0"
            />
            <span className="text-sm font-bold uppercase tracking-wider text-[#0B3D20] whitespace-nowrap">
              NA AVN VMS
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-7">
            {NAV_LINKS.map(link => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm font-semibold text-[#0B3D20]/80 hover:text-[#F59E0B] transition-colors whitespace-nowrap"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3 flex-shrink-0">
            <Link
              href="/login"
              className="hidden sm:inline-flex items-center justify-center rounded-lg border border-[#0B3D20] px-4 py-2 text-sm font-semibold text-[#0B3D20] hover:bg-[#0B3D20]/5 transition-colors min-h-[40px]"
            >
              Login
            </Link>
            <Link
              href="/dashboard"
              className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#0B3D20] px-4 py-2 text-sm font-semibold text-white hover:bg-[#124526] transition-colors min-h-[40px]"
            >
              Dashboard
            </Link>
            <button
              className="lg:hidden p-2 rounded-lg text-[#0B3D20] hover:bg-[#0B3D20]/10 transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-[rgba(85,107,47,0.15)] bg-white py-4 px-4 shadow-lg">
          <nav className="flex flex-col gap-1">
            {NAV_LINKS.map(link => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm font-semibold text-[#0B3D20]/80 hover:text-[#F59E0B] transition-colors py-2.5 min-h-[44px] flex items-center"
                onClick={() => setMobileOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-3 flex flex-col gap-2">
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-lg border border-[#0B3D20] px-4 py-2.5 text-sm font-semibold text-[#0B3D20] min-h-[44px]"
                onClick={() => setMobileOpen(false)}
              >
                Login
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center justify-center rounded-lg bg-[#0B3D20] px-4 py-2.5 text-sm font-semibold text-white min-h-[44px]"
                onClick={() => setMobileOpen(false)}
              >
                Dashboard
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}