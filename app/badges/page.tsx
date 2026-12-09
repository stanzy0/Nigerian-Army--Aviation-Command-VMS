'use client'

import { NaacLoader } from '@/components/ui/naac-loader'
import { useState, useEffect, useRef, useCallback } from 'react'
import { createRoot } from 'react-dom/client'
import { supabase } from '@/lib/supabase'
import { logAuditAction } from '@/lib/client/audit'
import {
  Printer,
  Eye,
  RefreshCw,
  QrCode,
  ShieldCheck,
  Clock3,
} from 'lucide-react'
import { getCurrentUser, PERMISSIONS, type UserRole } from '@/lib/auth-client'
import { getBadges, getBadgeById, reprintBadge, cancelBadge } from '@/lib/client/badges'
import { printBadgeWindow } from '@/lib/badge/badge-print'
import { buildBadgePdfFilename, getBadgeWatermark } from '@/lib/badge/badge-utils'
import { BADGE_PDF } from '@/lib/badge/badge-constants'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import BadgeLayout from '@/components/BadgeLayout'
import VisitorBadge from '@/components/VisitorBadge'
import type { VisitorBadge as VisitorBadgeType } from '@/lib/badge/badge-types'
import PremiumPageShell from '@/components/dashboard/premium/PremiumPageShell'
import PremiumStatCard from '@/components/dashboard/premium/PremiumStatCard'

interface Visit {
  id: string
  purpose: string
  status: string
  check_in_time: string | null
  check_out_time: string | null
  created_at: string
  visitor: { full_name: string; visitor_organization: string; photo_url?: string | null } | null
  employee: { full_name: string; department: string } | null
  badge?: VisitorBadgeType | null
}

const selectClasses = 'min-h-11 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 focus:border-[#176B35] focus:outline-none focus:ring-2 focus:ring-[#176B35]/20'

export default function BadgesPage() {
  const [badges, setBadges] = useState<VisitorBadgeType[]>([])
  const [visits, setVisits] = useState<Visit[]>([])
  const [loading, setLoading] = useState(true)
  const [authChecking, setAuthChecking] = useState(true)
  const [userRole, setUserRole] = useState<UserRole>('Receptionist')
  const [userEmail, setUserEmail] = useState('')
  const [userName, setUserName] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const status = params.get('status')
      if (status && ['Active', 'Expired', 'Checked Out', 'Cancelled'].includes(status)) {
        return status
      }
    }
    return 'all'
  })
  const [selectedBadge, setSelectedBadge] = useState<VisitorBadgeType | null>(null)
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const realtimeChannel = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const requestIdRef = useRef(0)

  const showNotification = useCallback((type: 'success' | 'error', message: string) => {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), 3000)
  }, [])

  // Debounce search term (~400ms)
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current)
    }
    debounceTimerRef.current = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm)
    }, 400)
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current)
      }
    }
  }, [searchTerm])

  const fetchBadges = useCallback(async () => {
    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller
    const currentRequestId = ++requestIdRef.current

    setLoading(true)
    try {
      const { getBadges } = await import('@/lib/client/badges')
      const data = await getBadges(debouncedSearchTerm, statusFilter, controller.signal)
      if (currentRequestId !== requestIdRef.current) return
      setBadges(data || [])
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      if (currentRequestId !== requestIdRef.current) return
      showNotification('error', error instanceof Error ? error.message : 'Failed to fetch badges')
    } finally {
      if (currentRequestId === requestIdRef.current) {
        setLoading(false)
      }
    }
  }, [debouncedSearchTerm, statusFilter, showNotification])

  const fetchVisits = async () => {
    try {
      const res = await fetch('/api/visits')
      if (res.ok) {
        const result = await res.json()
        const visitsData = result.data || []
        setVisits(visitsData.map((v: any) => ({ ...v, badge: null })))
      }
    } catch (error) {
      // ignore
    }
  }

  const setupRealtime = () => {
    if (realtimeChannel.current) {
      supabase.removeChannel(realtimeChannel.current)
    }

    realtimeChannel.current = supabase
      .channel('badges-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'visitor_badges' }, () => {
        fetchBadges()
        fetchVisits()
      })
      .subscribe()
  }

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const user = await getCurrentUser()
        if (!user) {
          window.location.href = '/login'
          return
        }
        if (!user.role) {
          window.location.href = '/unauthorized'
          return
        }
        if (!PERMISSIONS[user.role]?.includes('badges')) {
          window.location.href = '/unauthorized'
          return
        }
        setUserRole(user.role)
        setUserEmail(user.email)
        setUserName(user.full_name || user.email.split('@')[0])
        setAuthChecking(false)
        fetchVisits()
        setupRealtime()
      } catch (err) {
        console.error('[Auth check failed]', err)
        window.location.href = '/login'
        return
      }
    }
    checkAuth()

    return () => {
      if (realtimeChannel.current) {
        supabase.removeChannel(realtimeChannel.current)
      }
      abortControllerRef.current?.abort()
    }
  }, [])

  // Fetch badges when debounced search term or status filter changes, but only after auth
  useEffect(() => {
    if (!authChecking) {
      fetchBadges()
    }
  }, [fetchBadges, authChecking])

  const handleGenerateBadge = async (visitId: string) => {
    if (userRole !== 'Admin' && userRole !== 'Receptionist') {
      showNotification('error', 'Only Admin and Receptionist users can generate badges.')
      return
    }

    try {
      const { createBadge } = await import('@/lib/client/badges')
      const badge = await createBadge(visitId, 24)
      const visitorName = visits.find(v => v.id === visitId)?.visitor?.full_name || 'Visitor'
      await logAuditAction('Badge Generated', 'badge', badge.id, `Badge ${badge.badge_number} generated for ${visitorName}`)
      showNotification('success', `Badge ${badge.badge_number} generated successfully`)
      fetchBadges()
      fetchVisits()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate badge'
      if (message.includes('Badge already exists for this visit')) {
        showNotification('error', 'This visit already has a badge.')
      } else {
        showNotification('error', message)
      }
    }
  }

  const handleReprint = async (badgeId: string) => {
    try {
      await reprintBadge(badgeId)
      await printBadgeWindow(badgeId)
      const badge = badges.find(b => b.id === badgeId)
      await logAuditAction('Badge Reprinted', 'badge', badgeId, `Badge ${badge?.badge_number} reprinted`)
      showNotification('success', 'Badge reprinted successfully')
      fetchBadges()
    } catch (error) {
      showNotification('error', error instanceof Error ? error.message : 'Failed to reprint badge')
    }
  }

  const handleCancel = async (badgeId: string) => {
    try {
      await cancelBadge(badgeId)
      const badge = badges.find(b => b.id === badgeId)
      await logAuditAction('Badge Cancelled', 'badge', badgeId, `Badge ${badge?.badge_number} cancelled`)
      showNotification('success', 'Badge cancelled successfully')
      fetchBadges()
    } catch (error) {
      showNotification('error', error instanceof Error ? error.message : 'Failed to cancel badge')
    }
  }

  const handleDownloadPDF = async (badge: VisitorBadgeType) => {
    try {
      const watermark = badge.badge_status === 'Expired' ? 'EXPIRED' : badge.badge_status === 'Cancelled' ? 'CANCELLED' : undefined

      const container = document.createElement('div')
      container.style.cssText = 'position:fixed;left:-9999px;top:0;background:#ffffff;padding:24px;z-index:-1;'
      document.body.appendChild(container)

      const rootEl = document.createElement('div')
      container.appendChild(rootEl)

      const root = createRoot(rootEl)
      root.render(<BadgeLayout badge={badge} watermark={watermark} />)

      await new Promise<void>(resolve => {
        const raf = requestAnimationFrame(() => {
          setTimeout(resolve, 150)
        })
      })

      const canvas = await html2canvas(rootEl, {
        scale: 3,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
      })

      root.unmount()
      document.body.removeChild(container)

      const imgData = canvas.toDataURL('image/png')
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      })

      const pageWidth = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()
      const imgWidth = pageWidth - 20
      const imgHeight = (canvas.height * imgWidth) / canvas.width

      pdf.addImage(imgData, 'PNG', 10, 10, imgWidth, imgHeight)
      pdf.save(`Visitor_Badge_${badge.badge_number}.pdf`)
      showNotification('success', 'Badge PDF downloaded')
    } catch (error) {
      showNotification('error', error instanceof Error ? error.message : 'Failed to download PDF')
    }
  }

  const handlePrint = async (badgeId: string) => {
    try {
      await printBadgeWindow(badgeId)
      const badge = badges.find(b => b.id === badgeId)
      await logAuditAction('Badge Printed', 'badge', badgeId, `Badge ${badge?.badge_number} printed`)
      showNotification('success', 'Badge printed successfully')
      fetchBadges()
    } catch (error) {
      showNotification('error', error instanceof Error ? error.message : 'Failed to print badge')
    }
  }

  if (authChecking) {
    return (
        <div className="flex h-screen items-center justify-center bg-dashboard-bg">
          <NaacLoader className="h-8 w-8 text-[#F59E0B]" />
      </div>
    )
  }

  return (
    <PremiumPageShell
      userRole={userRole}
      userEmail={userEmail}
      userName={userName}
      currentPath="/badges"
      title="Badge Management"
      subtitle="Issue, review and reprint visitor badges"
      searchValue={searchTerm}
      onSearchChange={setSearchTerm}
      searchPlaceholder="Search badges..."
    >
        <section className="relative flex flex-col gap-5 overflow-hidden rounded-[24px] border border-[#176B35]/50 bg-gradient-to-br from-[#0B3D20] via-[#124526] to-[#0B0F08] p-5 shadow-[0_12px_35px_rgba(0,0,0,0.28)] sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border border-[#F59E0B]/10" />
          <div className="relative">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F8D47A]">Visitor credentials</p>
            <h2 className="mt-2 text-xl font-semibold text-white sm:text-2xl">Badge management</h2>
            <p className="mt-2 text-sm text-[#D3E3D0]">Manage active, expired and reprinted visitor badges.</p>
          </div>
          <div className="relative flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={selectClasses}
              >
                <option value="all">All Status</option>
                <option value="Active">Active</option>
                <option value="Expired">Expired</option>
                <option value="Checked Out">Checked Out</option>
                <option value="Cancelled">Cancelled</option>
              </select>
              <button
                onClick={fetchBadges}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-white/30 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-white/10"
              >
                <RefreshCw className="h-4 w-4" />
                <span className="hidden sm:inline">Refresh</span>
              </button>
          </div>
        </section>

        {notification && (
          <div className={`rounded-lg p-4 text-sm ${notification.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
            {notification.message}
          </div>
        )}

        <section aria-label="Badge statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <PremiumStatCard title="Active Badges" value={badges.filter(b => b.badge_status === 'Active').length} icon={QrCode} color="army" index={0} />
          <PremiumStatCard title="Expired Badges" value={badges.filter(b => b.badge_status === 'Expired').length} icon={Clock3} color="gray" index={1} />
          <PremiumStatCard title="Checked Out" value={badges.filter(b => b.badge_status === 'Checked Out').length} icon={ShieldCheck} color="olive" index={2} />
          <PremiumStatCard title="Reprints" value={badges.reduce((sum, b) => sum + (b.reprint_count || 0), 0)} icon={RefreshCw} color="gold" index={3} />
        </section>

        <section className="overflow-hidden rounded-[20px] border border-gray-200/70 bg-white shadow-[0_10px_30px_rgba(0,0,0,0.12)]">
          <div className="border-b border-gray-100 p-4 sm:p-5">
            <h2 className="text-lg font-semibold text-gray-900">Badge records</h2>
            <p className="mt-1 text-sm text-gray-500">Review badge status and issue history</p>
          </div>
          <div className="overflow-x-auto">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <NaacLoader className="h-6 w-6 text-[#0B3D20]" />
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50/80">
                  <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Badge #</th>
                  <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Visitor</th>
                  <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Host</th>
                  <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Status</th>
                  <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Issued</th>
                  <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Expires</th>
                  <th className="w-32 whitespace-nowrap px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {badges.map((badge) => (
                    <tr key={badge.id} className="transition-colors hover:bg-[#F4F7F1]">
                      <td className="px-4 py-3">
                        <span className="font-mono font-medium text-gray-900">{badge.badge_number}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {badge.visit?.visitor?.photo_url ? (
                            <img
                              src={badge.visit.visitor.photo_url}
                              alt={badge.visit.visitor.full_name || ''}
                              className="h-8 w-8 rounded-full object-cover"
                            />
                          ) : (
                            <div className="h-8 w-8 rounded-full bg-gray-200 flex items-center justify-center">
                              <span className="text-xs text-gray-500">
                                {(badge.visit?.visitor?.full_name || 'V').charAt(0).toUpperCase()}
                              </span>
                            </div>
                          )}
                          <div>
                            <p className="text-xs font-medium text-gray-900">
                              {badge.visit?.visitor?.full_name || '—'}
                            </p>
                            <p className="text-xs text-gray-500">
                              {badge.visit?.visitor?.visitor_organization || '—'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600">
                        {badge.visit?.employee?.full_name || '—'}
                        {badge.visit?.employee?.department && <span className="block text-gray-400">{badge.visit.employee.department}</span>}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          badge.badge_status === 'Active' ? 'bg-green-50 text-green-700 border-green-200' :
                          badge.badge_status === 'Expired' ? 'bg-red-50 text-red-700 border-red-200' :
                          badge.badge_status === 'Checked Out' ? 'bg-gray-50 text-gray-700 border-gray-200' :
                          'bg-red-50 text-red-700 border-red-200'
                        }`}>
                          {badge.badge_status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-600">
                        {badge.issued_at ? new Date(badge.issued_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-600">
                        {badge.expires_at ? new Date(badge.expires_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => setSelectedBadge(badge)}
                            disabled={!badge.visit}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#0B3D20]/10 px-3 py-1.5 text-xs font-medium text-[#0B3D20] transition-colors hover:bg-[#0B3D20]/15 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                          <button
                            onClick={() => handlePrint(badge.id)}
                            disabled={!badge.visit}
                            className="inline-flex items-center gap-1.5 rounded-full bg-green-50 text-green-700 px-3 py-1.5 text-xs font-medium hover:bg-green-100 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            Print
                          </button>
                          {badge.badge_status !== 'Cancelled' && badge.badge_status !== 'Expired' && (
                            <button
                              onClick={() => handleReprint(badge.id)}
                              disabled={badge.reprint_count >= 5}
                              className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 text-amber-700 px-3 py-1.5 text-xs font-medium hover:bg-amber-100 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              Reprint
                            </button>
                          )}
                          {badge.badge_status === 'Active' && (
                            <button
                              onClick={() => handleCancel(badge.id)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-red-50 text-red-700 px-3 py-1.5 text-xs font-medium hover:bg-red-100"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {!loading && badges.length === 0 && (
            <div className="py-12 text-center">
              <p className="text-gray-500">No badges found</p>
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-[20px] border border-gray-200/70 bg-white shadow-[0_10px_30px_rgba(0,0,0,0.12)]">
          <div className="border-b border-gray-100 p-4 sm:p-5">
            <h3 className="text-lg font-semibold text-gray-900">Generate badge for visit</h3>
            <p className="mt-1 text-sm text-gray-500">Issue credentials for approved or completed visits</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/80">
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Visitor</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Host</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Status</th>
                  <th className="w-40 px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {visits.map((visit) => (
                  <tr key={visit.id} className="transition-colors hover:bg-[#F4F7F1]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {visit.visitor?.photo_url ? (
                          <img
                            src={visit.visitor.photo_url}
                            alt={visit.visitor.full_name || ''}
                            className="h-8 w-8 rounded-full object-cover"
                          />
                        ) : (
                          <div className="h-8 w-8 rounded-full bg-gray-200 flex items-center justify-center">
                            <span className="text-xs text-gray-500">
                              {(visit.visitor?.full_name || 'V').charAt(0).toUpperCase()}
                            </span>
                          </div>
                        )}
                        <div>
                          <p className="text-xs font-medium text-gray-900">{visit.visitor?.full_name || '—'}</p>
                          <p className="text-xs text-gray-500">{visit.visitor?.visitor_organization || '—'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600">{visit.employee?.full_name || '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        visit.status === 'approved' ? 'bg-[#0B3D20]/10 text-[#0B3D20] border-[#0B3D20]/20' :
                        visit.status === 'checked_in' ? 'bg-green-50 text-green-700 border-green-200' :
                        visit.status === 'checked_out' ? 'bg-gray-50 text-gray-700 border-gray-200' :
                        'bg-amber-50 text-amber-700 border-amber-200'
                      }`}>
                         {(visit.status || 'unknown').replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {visit.badge ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => setSelectedBadge(visit.badge!)}
                            disabled={!visit.badge}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#0B3D20]/10 px-3 py-1.5 text-xs font-medium text-[#0B3D20] transition-colors hover:bg-[#0B3D20]/15 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                          <button
                            onClick={() => handlePrint(visit.badge!.id)}
                            disabled={!visit.badge}
                            className="inline-flex items-center gap-1.5 rounded-full bg-green-50 text-green-700 px-3 py-1.5 text-xs font-medium hover:bg-green-100 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            Print
                          </button>
                          <button
                            onClick={() => handleReprint(visit.badge!.id)}
                            disabled={(visit.badge!.reprint_count || 0) >= 5}
                            className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 text-amber-700 px-3 py-1.5 text-xs font-medium hover:bg-amber-100 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Reprint
                          </button>
                          <button
                            onClick={() => handleCancel(visit.badge!.id)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-red-50 text-red-700 px-3 py-1.5 text-xs font-medium hover:bg-red-100"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : ['approved', 'checked_in', 'checked_out'].includes(visit.status) && (userRole === 'Admin' || userRole === 'Receptionist') ? (
                        <button
                          onClick={() => handleGenerateBadge(visit.id)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#0B3D20] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#124526]"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          Generate Badge
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {selectedBadge && (
          <VisitorBadge
            badge={{
              ...selectedBadge,
              visit: selectedBadge.visit as Visit,
            }}
            onClose={() => setSelectedBadge(null)}
            onPrint={() => handlePrint(selectedBadge.id)}
            onDownload={() => handleDownloadPDF(selectedBadge)}
            onReprint={() => handleReprint(selectedBadge.id)}
          />
        )}
    </PremiumPageShell>
  )
}



