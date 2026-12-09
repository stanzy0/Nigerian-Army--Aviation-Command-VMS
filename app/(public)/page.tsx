'use client'

import { useState, useEffect } from 'react'
import ImageWithFallback from '@/components/ui/ImageWithFallback'
import MilitaryHeader from '@/components/layout/MilitaryHeader'
import Link from 'next/link'
import {
  ShieldCheck,
  UserCheck,
  CheckCircle,
  FileText,
  ScanLine,
  Activity,
} from 'lucide-react'
import { BirthdayCelebration } from '@/components/birthday/BirthdayCelebration'

const FEATURES = [
  {
    icon: FileText,
    title: 'Secure Registration',
    desc: 'Register visitors accurately and securely before access is granted.',
  },
  {
    icon: ShieldCheck,
    title: 'Controlled Access',
    desc: 'Support authorised approval and visitor access workflows.',
  },
  {
    icon: ScanLine,
    title: 'Digital Badges & QR Codes',
    desc: 'Generate and validate visitor badges using digital identification.',
  },
  {
    icon: Activity,
    title: 'Real-Time Monitoring',
    desc: 'Provide authorised personnel with up-to-date visitor information.',
  },
]

const HERO_FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Secure & Reliable',
    desc: 'Advanced security ensures your data and visitors are protected at all times.',
  },
  {
    icon: UserCheck,
    title: 'Visitor Management',
    desc: 'Easily track and manage visitors in real time with a centralized system.',
  },
  {
    icon: Activity,
    title: 'Real-time Monitoring',
    desc: 'Monitor visitor activities and generate reports for better decision-making.',
  },
  {
    icon: CheckCircle,
    title: 'Instant Notifications',
    desc: 'Receive real-time alerts and updates for visitor check-ins, approvals, and more.',
  },
]

const STEPS = [
  { number: '01', title: 'Register', desc: 'Visitor information is securely captured.' },
  { number: '02', title: 'Verify', desc: 'Required visitor information is reviewed and validated.' },
  { number: '03', title: 'Approve', desc: 'Authorised personnel review and approve the visit.' },
  { number: '04', title: 'Access', desc: 'Approved visitors receive the appropriate badge or access clearance.' },
]

interface GalleryImage {
  src: string
  alt: string
}

interface GalleryItem {
  caption: string
  images: GalleryImage[]
}

const GALLERY: GalleryItem[] = [
  { caption: 'Main Entrance', images: [{ src: '/images/home/gate.jpg', alt: 'Main gate' }] },
  { caption: 'Command Wing', images: [{ src: '/images/home/command.jpg', alt: 'Command building' }] },
  {
    caption: 'Reception',
    images: [
      { src: '/images/home/campus.jpg', alt: 'Reception desk' },
      { src: '/images/home/campus1.jpg', alt: 'Reception entrance' },
    ],
  },
  { caption: 'Waiting Room', images: [{ src: '/images/home/auditorium.jpg', alt: 'Waiting Room' }] },
]

function GalleryCard({ item }: { item: GalleryItem }) {
  const [activeImageIndex, setActiveImageIndex] = useState(0)
  const activeImage = item.images[activeImageIndex]

  useEffect(() => {
    if (item.images.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const interval = window.setInterval(() => {
      setActiveImageIndex(index => (index + 1) % item.images.length)
    }, 5000)

    return () => window.clearInterval(interval)
  }, [item.images.length])

  return (
    <div
      role={item.images.length > 1 ? 'group' : undefined}
      aria-label={item.images.length > 1 ? `${item.caption} photos` : undefined}
      className="group relative overflow-hidden border border-[rgba(23,107,53,0.25)] bg-[#0B3D20]"
    >
      <div className="aspect-[4/3]">
        <img
          src={activeImage.src}
          alt={activeImage.alt}
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          loading="lazy"
        />
      </div>
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-4 translate-y-2 group-hover:translate-y-0 transition-transform duration-300">
        <div>
          <div className="h-px w-8 bg-[#F59E0B]/60 mb-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          <p className="text-xs font-semibold text-[#FFFFFF] [text-shadow:0_1px_6px_rgba(0,0,0,0.9)]">{item.caption}</p>
        </div>
        {item.images.length > 1 && (
          <div className="flex items-center gap-1" aria-label="Choose reception photo">
            {item.images.map((image, index) => (
              <button
                key={image.src}
                type="button"
                aria-label={`Show ${item.caption.toLowerCase()} photo ${index + 1}`}
                aria-pressed={index === activeImageIndex}
                onClick={() => setActiveImageIndex(index)}
                className={`flex min-h-11 min-w-11 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] ${
                  index === activeImageIndex ? 'text-[#F59E0B]' : 'text-white/70 hover:text-white'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${index === activeImageIndex ? 'bg-[#F59E0B]' : 'bg-white/70'}`} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default function PublicLandingPage() {
  const [branding, setBranding] = useState<{
    college_name: string
    logo_url: string | null
    department_logo_url: string | null
    primary_color: string
    secondary_color: string
    accent_color: string
  } | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch('/api/branding')
      .then(res => res.ok ? res.json() : { data: null })
      .then(json => {
        if (cancelled || !json?.data) return
        setBranding({
          college_name: json.data.college_name || 'Nigerian Army Aviation Command',
          logo_url: json.data.logo_url,
          department_logo_url: json.data.department_logo_url,
          primary_color: json.data.primary_color || '#0B3D20',
          secondary_color: json.data.secondary_color || '#176B35',
          accent_color: json.data.accent_color || '#F59E0B',
        })
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  const primaryColor = branding?.primary_color || '#0B3D20'
  const secondaryColor = branding?.secondary_color || '#176B35'
  const accentColor = branding?.accent_color || '#F59E0B'
  const institutionLogo = '/images/army logo.png'
  const collegeName = branding?.college_name || 'Nigerian Army Aviation Command'
  const year = new Date().getFullYear()

  return (
    <div className="min-h-screen bg-[#0B3D20] text-[#FFFFFF]">
      <MilitaryHeader />

      <main>
        <section
          id="home"
          className="relative overflow-hidden bg-[#0B3D20]"
          style={{
            backgroundImage: "url('/images/home/hero.jpg')",
            backgroundSize: 'cover',
            backgroundPosition: 'center 35%',
          }}
        >
          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16 pb-20 lg:pt-28 lg:pb-28">
            <div className="max-w-3xl animate-vms-fade-in-up [text-shadow:0_2px_12px_rgba(0,0,0,0.85)]">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded border border-[rgba(200,166,70,0.35)] bg-[rgba(200,166,70,0.08)] mb-6">
                <div className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#F59E0B]">
                  Nigerian Army Aviation Command
                </span>
              </div>

              <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-[#FFFFFF] leading-[1.1]">
                Secure. Track. Manage Visitors <span className="text-[#F59E0B]">Efficiently.</span>
              </h1>

              <p className="mt-5 text-sm sm:text-base text-[#E8EAD3] leading-relaxed max-w-xl">
                NA AVN VMS provides a secure and efficient way to manage visitors, maintain records, and ensure the safety of Nigerian Army Aviation Command.
              </p>

              <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-start gap-3 sm:gap-4">
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2 rounded border border-[#F59E0B] bg-[#F59E0B] px-8 py-3.5 text-sm font-bold text-[#FFFFFF] hover:bg-[#D97706] transition-colors min-h-[48px]"
                >
                  Login
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2 rounded border border-[#F59E0B] bg-transparent px-8 py-3.5 text-sm font-bold text-[#FFFFFF] hover:bg-[#F59E0B]/10 transition-colors min-h-[48px]"
                >
                  Staff Portal
                </Link>
                <Link
                  href="#how-it-works"
                  className="inline-flex items-center justify-center gap-2 rounded border border-[rgba(245,245,220,0.4)] bg-transparent px-8 py-3.5 text-sm font-bold text-[#FFFFFF] hover:bg-white/10 transition-colors min-h-[48px]"
                >
                  How It Works
                </Link>
              </div>
            </div>

            {/* Feature cards near the bottom of the hero */}
            <div className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {HERO_FEATURES.map((feature, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-[rgba(200,166,70,0.25)] bg-[#0B3D20]/70 backdrop-blur-md p-5 hover:border-[rgba(200,166,70,0.5)] transition-colors"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="p-2 rounded-lg bg-[#0B3D20]/30 text-[#F59E0B]">
                      <feature.icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-sm font-semibold text-[#FFFFFF]">{feature.title}</h3>
                  </div>
                  <p className="text-xs text-[#C9CDB4] leading-relaxed">{feature.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="absolute bottom-0 left-0 right-0" aria-hidden="true">
            <svg viewBox="0 0 1440 40" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full">
              <path d="M0 40L60 35C120 30 240 20 360 18C480 16 600 22 720 24C840 26 960 24 1080 22C1200 20 1320 18 1380 17L1440 16V40H0Z" fill="#0B3D20" />
            </svg>
          </div>
        </section>

        <BirthdayCelebration />

        <div className="h-px w-full bg-gradient-to-r from-transparent via-[rgba(23,107,53,0.3)] to-transparent" aria-hidden="true" />

        <section id="about" className="py-20 bg-[#0B3D20]">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl mx-auto text-center">
              <h2 className="text-xl sm:text-2xl font-bold text-[#FFFFFF] tracking-tight">About the Nigerian Army Aviation Command</h2>
              <p className="mt-4 text-sm sm:text-base text-[#C9E4C5] leading-relaxed">
                This integrated platform is designed for the Nigerian Army Aviation Command. It provides secure visitor registration, host verification, access control, and real-time monitoring to maintain institutional security and accountability.
              </p>
            </div>
          </div>
        </section>

        <div className="h-px w-full bg-gradient-to-r from-transparent via-[rgba(23,107,53,0.3)] to-transparent" aria-hidden="true" />

        <section className="py-20 bg-[#0B3D20]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-10">
              <h2 className="text-xl sm:text-2xl font-bold text-[#FFFFFF] tracking-tight">Campus Gallery</h2>
                <p className="mt-2 text-sm text-[#C9E4C5] max-w-2xl mx-auto">
                  A glimpse of Nigerian Army Aviation Command facilities.
                </p>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {GALLERY.map(item => <GalleryCard key={item.caption} item={item} />)}
            </div>
          </div>
        </section>

        <div className="h-px w-full bg-gradient-to-r from-transparent via-[rgba(23,107,53,0.3)] to-transparent" aria-hidden="true" />

        <section id="features" className="py-20 bg-[#124526]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-10">
              <h2 className="text-xl sm:text-2xl font-bold text-[#FFFFFF] tracking-tight">Modern Visitor Management</h2>
              <p className="mt-2 text-sm text-[#C9E4C5] max-w-2xl mx-auto">
                A comprehensive platform supporting secure and efficient visitor processing.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {FEATURES.map((feature, i) => (
                <div
                  key={i}
                  className="border border-[rgba(23,107,53,0.25)] bg-[#0B3D20] p-5 hover:border-[rgba(200,166,70,0.35)] transition-colors"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="p-2 bg-[#0B3D20]/10 text-[#F59E0B]">
                      <feature.icon className="h-4 w-4" />
                    </div>
                    <h3 className="text-sm font-semibold text-[#FFFFFF]">{feature.title}</h3>
                  </div>
                  <p className="text-xs text-[#C9E4C5] leading-relaxed">{feature.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="h-px w-full bg-gradient-to-r from-transparent via-[rgba(23,107,53,0.3)] to-transparent" aria-hidden="true" />

        <section id="how-it-works" className="py-20 bg-[#0B3D20]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-12">
              <h2 className="text-xl sm:text-2xl font-bold text-[#FFFFFF] tracking-tight">How It Works</h2>
              <p className="mt-2 text-sm text-[#C9E4C5]">A simple and secure visitor processing workflow.</p>
            </div>

            <div className="hidden md:block">
              <div className="relative">
                <div className="absolute top-5 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[rgba(23,107,53,0.5)] to-transparent" />
                <div className="grid grid-cols-4 gap-8">
                  {STEPS.map((step, i) => (
                    <div key={i} className="relative text-center">
                      <div className="mx-auto w-10 h-10 rounded-full border-2 border-[#F59E0B] bg-[#0B3D20] flex items-center justify-center mb-4 relative z-10">
                        <span className="text-sm font-bold text-[#F59E0B]">{step.number}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-[#FFFFFF]">{step.title}</h3>
                      <p className="mt-2 text-xs text-[#C9E4C5] leading-relaxed">{step.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="md:hidden space-y-6">
              {STEPS.map((step, i) => (
                <div key={i} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div className="w-10 h-10 rounded-full border-2 border-[#F59E0B] bg-[#0B3D20] flex items-center justify-center flex-shrink-0">
                      <span className="text-xs font-bold text-[#F59E0B]">{step.number}</span>
                    </div>
                    {i < STEPS.length - 1 && <div className="w-px flex-1 bg-[rgba(23,107,53,0.5)] mt-2" />}
                  </div>
                  <div className="pb-6">
                    <h3 className="text-sm font-semibold text-[#FFFFFF]">{step.title}</h3>
                    <p className="mt-1 text-xs text-[#C9E4C5] leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="h-px w-full bg-gradient-to-r from-transparent via-[rgba(23,107,53,0.3)] to-transparent" aria-hidden="true" />

        <section id="security" className="relative py-20 overflow-hidden bg-[#0B3D20]">
          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto text-center">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded border border-[rgba(200,166,70,0.3)] bg-[rgba(200,166,70,0.05)] mb-6">
                <ShieldCheck className="h-4 w-4 text-[#F59E0B]" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#F59E0B]">
                  Security Through Accountability
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-bold text-[#FFFFFF] tracking-tight">
                Maintaining Institutional Security
              </h2>
              <p className="mt-4 text-sm sm:text-base text-[#C9E4C5] leading-relaxed">
                The VMS helps maintain accurate visitor records, controlled approval workflows and reliable access information. Every visit is verified, approved and recorded for institutional accountability and security.
              </p>

              <div className="mt-10 grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Secure Registration', Icon: CheckCircle },
                  { label: 'Digital Badge Management', Icon: CheckCircle },
                  { label: 'Real-Time Monitoring', Icon: CheckCircle },
                  { label: 'Role-Based Access', Icon: CheckCircle },
                ].map(item => (
                  <div key={item.label} className="text-center p-4 rounded border border-[rgba(23,107,53,0.25)] bg-[#0B3D20]/60">
                    <item.Icon className="h-5 w-5 text-[#F59E0B] mx-auto mb-2" />
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#C9E4C5]">{item.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <div className="h-px w-full bg-gradient-to-r from-transparent via-[rgba(23,107,53,0.3)] to-transparent" aria-hidden="true" />

        <section id="contact" className="py-20 bg-[#0B3D20] relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#F59E0B]/40 to-transparent" />
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto text-center">
              <h2 className="text-xl sm:text-2xl font-bold text-[#FFFFFF] tracking-tight">Secure Access Starts Here</h2>
              <p className="mt-3 text-sm sm:text-base text-[#C9E4C5]">
                Authorised personnel can sign in to manage visitors, approvals and security.
              </p>
              <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-lg border border-[#F59E0B] bg-[#F59E0B] px-8 py-3.5 text-sm font-bold text-[#FFFFFF] hover:bg-[#D97706] transition-colors min-h-[48px]"
                >
                  Login
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-lg border border-[#F59E0B] bg-transparent px-8 py-3.5 text-sm font-bold text-[#FFFFFF] hover:bg-[#F59E0B]/10 transition-colors min-h-[48px]"
                >
                  Staff Portal
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#0B3D20] border-t border-[rgba(23,107,53,0.2)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex flex-col items-center text-center gap-6">
            <div className="flex items-center gap-4">
              <ImageWithFallback
                src={institutionLogo}
                alt="NA AVN VMS Logo"
                className="h-10 w-10 sm:h-12 sm:w-12 object-contain"
              />
            </div>

            <div className="space-y-1">
              <p className="text-sm font-bold text-[#FFFFFF] uppercase tracking-wider">NA AVN VMS</p>
              <p className="text-xs text-[#C9E4C5]">Nigerian Army Aviation Command</p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-6">
              <div className="flex items-center gap-2 text-xs text-[#C9E4C5]">
                <ShieldCheck className="h-4 w-4 text-[#F59E0B]" />
                <span>Secure Platform</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-[#C9E4C5]">
                <CheckCircle className="h-4 w-4 text-[#F59E0B]" />
                <span>NA Military Standard</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-[#C9E4C5]">
                <Activity className="h-4 w-4 text-[#F59E0B]" />
                <span>24/7 Support</span>
              </div>
            </div>

            <div className="flex items-center gap-6">
              <Link href="#home" className="text-xs text-[#C9E4C5] hover:text-[#F59E0B] transition-colors">
                Home
              </Link>
              <Link href="#about" className="text-xs text-[#C9E4C5] hover:text-[#F59E0B] transition-colors">
                About Us
              </Link>
              <Link href="#features" className="text-xs text-[#C9E4C5] hover:text-[#F59E0B] transition-colors">
                Features
              </Link>
              <Link href="#how-it-works" className="text-xs text-[#C9E4C5] hover:text-[#F59E0B] transition-colors">
                How It Works
              </Link>
              <Link href="#contact" className="text-xs text-[#C9E4C5] hover:text-[#F59E0B] transition-colors">
                Contact
              </Link>
            </div>

            <div className="pt-6 border-t border-[rgba(23,107,53,0.2)] w-full">
              <p className="text-[10px] text-[#C9E4C5]">&copy; {year} NA AVN VMS. All Rights Reserved.</p>
              <p className="text-[10px] font-semibold text-[#F59E0B] uppercase tracking-wider mt-1">Authorized Access Only</p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
