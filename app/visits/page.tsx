'use client'

import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { isDemoMode } from '@/lib/demo'
import { getVisits as getDemoVisits } from '@/lib/demo/mockData'
import { logAuditAction } from '@/lib/client/audit'
import { getAuthHeaders } from '@/lib/client/api'
import { Loader2, CheckCircle, XCircle, LogIn, LogOut, QrCode, Eye, Printer, RefreshCw, X, Clock3 } from 'lucide-react'
import { getCurrentUser, PERMISSIONS, type UserRole } from '@/lib/auth-client'
import VisitorBadge from '@/components/VisitorBadge'
import { createBadge } from '@/lib/client/badges'
import { printBadgeWindow } from '@/lib/badge/badge-print'
import type { VisitorBadge as VisitorBadgeType } from '@/lib/badge/badge-types'
import PremiumPageShell from '@/components/dashboard/premium/PremiumPageShell'
import PremiumStatCard from '@/components/dashboard/premium/PremiumStatCard'

type Badge = VisitorBadgeType

interface Visit {
  id: string
  visitor_id: string
  employee_id: string
  purpose: string
  status: 'pending' | 'approved' | 'rejected' | 'checked_in' | 'checked_out'
  pa_commander_comment?: string | null
  check_in_time: string | null
  check_out_time: string | null
  created_at: string
  visitor: { full_name: string; visitor_organization: string; photo_url?: string | null; doc_type?: string | null; doc_number?: string | null; doc_front_url?: string | null } | null
  employee: { full_name: string; department?: string | null; office_location?: string | null } | null
  badge?: Badge | null
}

const selectClasses = 'min-h-11 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 focus:border-[#176B35] focus:outline-none focus:ring-2 focus:ring-[#176B35]/20'

export default function VisitsPage() {
  const [visits, setVisits] = useState<Visit[]>([])
  const [loading, setLoading] = useState(true)
  const [authChecking, setAuthChecking] = useState(true)
  const [userRole, setUserRole] = useState<UserRole>('Receptionist')
  const [userEmail, setUserEmail] = useState('')
  const [userName, setUserName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const status = params.get('status')
      if (status && ['pending', 'approved', 'rejected', 'checked_in', 'checked_out'].includes(status)) {
        return status
      }
    }
    return 'all'
  })
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [selectedBadge, setSelectedBadge] = useState<Badge | null>(null)
  const realtimeChannel = useRef<ReturnType<typeof supabase.channel> | null>(null)

  const canManageBadges = userRole === 'Admin' || userRole === 'Receptionist'
  const canApproveVisits =
    userRole === 'Admin' ||
    userRole === 'PA_TO_DIRECTOR' ||
    userRole === 'PA_TO_CI' ||
    userRole === 'PA_TO_COMMANDER'

  function showNotification(type: 'success' | 'error', message: string) {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), 3000)
  }

  function setupRealtime() {
    if (isDemoMode()) return

    if (realtimeChannel.current) {
      supabase.removeChannel(realtimeChannel.current)
    }

    realtimeChannel.current = supabase
      .channel('visits-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'visits' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            fetchVisits()
          } else if (payload.eventType === 'UPDATE') {
            fetchVisits()
          } else if (payload.eventType === 'DELETE') {
            setVisits(prev => prev.filter(v => v.id !== (payload.old as Visit).id))
          }
        }
      )
      .subscribe()
  }

  async function fetchVisits() {
    setLoading(true)
    setError(null)

    try {
      if (isDemoMode()) {
        const demoData = getDemoVisits()
        setVisits(demoData as Visit[])
        setLoading(false)
        return
      }

      const res = await fetch('/api/visits')
      if (!res.ok) {
        throw new Error(`Failed to fetch visits: ${res.status}`)
      }
      const result = await res.json()
      setVisits(result.data || [])
      setLoading(false)
    } catch (err) {
      console.error('Failed to load visits:', err)
      setError(err instanceof Error ? err.message : 'Failed to load visits')
      setLoading(false)
    }
  }

  useEffect(() => {
    const checkAuth = async () => {
      const user = await getCurrentUser()
      if (!user) {
        window.location.href = '/login'
        return
      }
      if (!user.role) {
        window.location.href = '/unauthorized'
        return
      }
      if (!PERMISSIONS[user.role]?.includes('visits')) {
        window.location.href = '/unauthorized'
        return
      }
      setUserRole(user.role)
      setUserEmail(user.email)
      setUserName(user.full_name || user.email.split('@')[0])
      setAuthChecking(false)
      fetchVisits()
      setupRealtime()
    }
    checkAuth()

    return () => {
      if (!isDemoMode() && realtimeChannel.current) {
        supabase.removeChannel(realtimeChannel.current)
      }
    }
  }, [])

  const handleStatusChange = async (visitId: string, newStatus: string) => {
    setActionLoading(visitId)
    try {
      const res = await fetch(`/api/visits/${visitId}/status?id=${visitId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) },
        body: JSON.stringify({ status: newStatus }),
      })
      const result = await res.json().catch(() => ({}))
      if (!res.ok || !result.success) {
        setNotification({ type: 'error', message: result.message || 'Failed to update visit status' })
      } else {
        setNotification({ type: 'success', message: `Visit ${newStatus.replace('_', ' ')} successfully` })
        const updatedVisit = result.data
        if (updatedVisit) {
          setVisits(prev => prev.map(v => v.id === visitId ? { ...updatedVisit, badge: prev.find(p => p.id === visitId)?.badge } : v))
        }
        if (newStatus === 'approved' && canManageBadges) {
          await handleGenerateBadge(visitId)
        }
        fetchVisits()
      }
    } catch (err) {
      setNotification({ type: 'error', message: 'Failed to update visit status' })
    }
    setActionLoading(null)
  }

  const handleGenerateBadge = async (visitId: string) => {
    if (!canManageBadges) {
      showNotification('error', 'Only Admin and Receptionist users can generate badges.')
      return
    }

    try {
      const visit = visits.find(v => v.id === visitId)
      if (visit?.badge?.id) {
        showNotification('error', 'This visit already has a badge.')
        return
      }

      const badge = await createBadge(visitId, 24)
      const visitName = visit?.visitor?.full_name || 'visitor'
      await logAuditAction('Badge Generated', 'badge', badge.id, `Badge ${badge.badge_number} generated for ${visitName}`)
      showNotification('success', `Badge ${badge.badge_number} generated successfully`)
      fetchVisits()
    } catch (error) {
      showNotification('error', error instanceof Error ? error.message : 'Failed to generate badge')
    }
  }

  const handlePrintBadge = async (badgeId: string) => {
    try {
      await printBadgeWindow(badgeId)
      showNotification('success', 'Badge printed successfully')
      fetchVisits()
    } catch (error) {
      showNotification('error', error instanceof Error ? error.message : 'Failed to print badge')
    }
  }

  const handleReprintBadge = async (badgeId: string) => {
    try {
      const { reprintBadge } = await import('@/lib/client/badges')
      await reprintBadge(badgeId)
      await printBadgeWindow(badgeId)
      showNotification('success', 'Badge reprinted successfully')
      fetchVisits()
    } catch (error) {
      showNotification('error', error instanceof Error ? error.message : 'Failed to reprint badge')
    }
  }

  const handleCancelBadge = async (badgeId: string) => {
    try {
      const { cancelBadge } = await import('@/lib/client/badges')
      await cancelBadge(badgeId)
      showNotification('success', 'Badge cancelled successfully')
      fetchVisits()
    } catch (error) {
      showNotification('error', error instanceof Error ? error.message : 'Failed to cancel badge')
    }
  }

const statusStyles: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  approved: 'bg-[#0B3D20]/10 text-[#0B3D20] border-[#0B3D20]/20',
  rejected: 'bg-red-50 text-red-700 border-red-200',
  checked_in: 'bg-green-50 text-green-700 border-green-200',
  checked_out: 'bg-gray-50 text-gray-700 border-gray-200',
}

  const filteredVisits = visits.filter((v) => {
    const matchesSearch =
      (v.visitor?.full_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (v.visitor?.visitor_organization || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (v.employee?.full_name || '').toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = statusFilter === 'all' || v.status === statusFilter
    return matchesSearch && matchesStatus
  })

  if (authChecking) {
    return (
      <div className="flex h-screen items-center justify-center bg-dashboard-bg">
        <Loader2 className="h-8 w-8 animate-spin text-[#F59E0B]" />
      </div>
    )
  }

  return (
    <PremiumPageShell
      userRole={userRole}
      userEmail={userEmail}
      userName={userName}
      currentPath="/visits"
      title="Visit Management"
      subtitle="Track approvals, check-ins and visitor activity"
      searchValue={searchTerm}
      onSearchChange={setSearchTerm}
      searchPlaceholder="Search visits..."
    >
        <section className="relative flex flex-col gap-5 overflow-hidden rounded-[24px] border border-[#176B35]/50 bg-gradient-to-br from-[#0B3D20] via-[#124526] to-[#0B0F08] p-5 shadow-[0_12px_35px_rgba(0,0,0,0.28)] sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border border-[#F59E0B]/10" />
          <div className="relative">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F8D47A]">Visitor operations</p>
            <h2 className="mt-2 text-xl font-semibold text-white sm:text-2xl">Visit management</h2>
            <p className="mt-2 text-sm text-[#D3E3D0]">Review requests and manage visitor movement through the facility.</p>
          </div>
          <div className="relative">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={selectClasses}
              >
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="checked_in">Checked In</option>
                <option value="checked_out">Checked out</option>
              </select>
          </div>
        </section>

        <section aria-label="Visit statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <PremiumStatCard title="Pending" value={visits.filter(v => v.status === 'pending').length} icon={Clock3} color="gold" index={0} />
          <PremiumStatCard title="Approved" value={visits.filter(v => v.status === 'approved').length} icon={CheckCircle} color="army" index={1} />
          <PremiumStatCard title="Checked In" value={visits.filter(v => v.status === 'checked_in').length} icon={LogIn} color="olive" index={2} />
          <PremiumStatCard title="Checked Out" value={visits.filter(v => v.status === 'checked_out').length} icon={LogOut} color="gray" index={3} />
        </section>

        {notification && (
          <div className={`rounded-lg p-4 text-sm ${notification.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{notification.message}</div>
        )}

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
            <p className="text-sm font-medium text-red-800">Unable to load visits.</p>
            <p className="text-xs text-red-600 mt-1">{error}</p>
            <button
              onClick={fetchVisits}
              className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
            >
              <RefreshCw className="h-4 w-4" />
              Try Again
            </button>
          </div>
        )}

        {!error && (
        <section className="overflow-hidden rounded-[20px] border border-gray-200/70 bg-white shadow-[0_10px_30px_rgba(0,0,0,0.12)]">
          <div className="border-b border-gray-100 p-4 sm:p-5">
            <h2 className="text-lg font-semibold text-gray-900">Visit records</h2>
            <p className="mt-1 text-sm text-gray-500">Showing {filteredVisits.length} of {visits.length} visits</p>
          </div>
          <div className="overflow-x-auto">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-[#0B3D20]" />
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50/80">
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Visitor Name</th>
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Visitor Organization</th>
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Host Employee</th>
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Purpose</th>
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Status</th>
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Created</th>
                    <th className="w-64 whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Commander&apos;s Message</th>
                    <th className="w-40 whitespace-nowrap px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredVisits.map((visit) => (
                    <tr key={visit.id} className="transition-colors hover:bg-[#F4F7F1]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {visit.visitor?.photo_url ? (
                            <img
                              src={visit.visitor.photo_url}
                              alt={visit.visitor?.full_name || ''}
                              className="h-8 w-8 rounded-full object-cover"
                            />
                          ) : (
                            <div className="h-8 w-8 rounded-full bg-gray-200 flex items-center justify-center">
                              <span className="text-xs text-gray-500">
                                 {(visit.visitor?.full_name || '?').charAt(0).toUpperCase()}
                              </span>
                            </div>
                          )}
                          <span className="font-medium text-gray-900">{visit.visitor?.full_name || '—'}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{visit.visitor?.visitor_organization || '—'}</td>
                      <td className="px-4 py-3 text-gray-600">{visit.employee?.full_name || '—'}</td>
                      <td className="px-4 py-3 text-gray-600">{visit.purpose || '—'}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium w-fit ${statusStyles[visit.status]}`}>
                             {(visit.status || 'unknown').replace('_', ' ')}
                          </span>
                          {visit.badge && (
                            <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium w-fit ${
                              visit.badge.badge_status === 'Active' ? 'bg-green-50 text-green-700 border-green-200' :
                              visit.badge.badge_status === 'Expired' ? 'bg-red-50 text-red-700 border-red-200' :
                              'bg-gray-50 text-gray-700 border-gray-200'
                            }`}>
                              Badge: {visit.badge.badge_status}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                        {visit.created_at ? new Date(visit.created_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-4 py-3">
                        {visit.pa_commander_comment ? (
                          <div className="max-w-[200px]">
                            <p className="text-xs font-medium text-[#0B3D20]">Commander&apos;s Liaison Message:</p>
                            <p className="max-w-[200px] truncate text-xs text-gray-600">{visit.pa_commander_comment}</p>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-500">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          {visit.status === 'pending' && canApproveVisits && (
                            <>
                              <button
                                onClick={() => handleStatusChange(visit.id, 'approved')}
                                disabled={actionLoading === visit.id}
                                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-green-500 to-emerald-600 px-4 py-1.5 text-xs font-semibold text-white shadow-md shadow-green-500/20 hover:shadow-lg hover:shadow-green-500/30 hover:scale-105 active:scale-95 disabled:opacity-50 disabled:hover:scale-100 transition-all duration-200"
                              >
                                {actionLoading === visit.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle className="h-3.5 w-3.5" />}
                                Accept
                              </button>
                              <button
                                onClick={() => handleStatusChange(visit.id, 'rejected')}
                                disabled={actionLoading === visit.id}
                                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-red-500 to-rose-600 px-4 py-1.5 text-xs font-semibold text-white shadow-md shadow-red-500/20 hover:shadow-lg hover:shadow-red-500/30 hover:scale-105 active:scale-95 disabled:opacity-50 disabled:hover:scale-100 transition-all duration-200"
                              >
                                {actionLoading === visit.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
                                Reject
                              </button>
                            </>
                          )}
                          {visit.status === 'approved' && (
                            <>
                              <button
                                onClick={() => handleStatusChange(visit.id, 'checked_in')}
                                disabled={actionLoading === visit.id}
                                className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#0B3D20] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#124526] disabled:opacity-50"
                              >
                                {actionLoading === visit.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogIn className="h-3.5 w-3.5" />}
                                Check In
                              </button>
                              {!visit.badge && canManageBadges && (
                                <button
                                  onClick={() => handleGenerateBadge(visit.id)}
                                  disabled={actionLoading === visit.id}
                                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-1.5 text-xs font-semibold text-white shadow-md shadow-amber-500/20 hover:shadow-lg hover:shadow-amber-500/30 hover:scale-105 active:scale-95 disabled:opacity-50 disabled:hover:scale-100 transition-all duration-200"
                                >
                                  {actionLoading === visit.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <QrCode className="h-3.5 w-3.5" />}
                                  Generate Badge
                                </button>
                              )}
                            </>
                          )}
                          {visit.status === 'checked_in' && (
                            <>
                              <button
                                onClick={() => handleStatusChange(visit.id, 'checked_out')}
                                disabled={actionLoading === visit.id}
                                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-purple-500 to-violet-600 px-4 py-1.5 text-xs font-semibold text-white shadow-md shadow-purple-500/20 hover:shadow-lg hover:shadow-purple-500/30 hover:scale-105 active:scale-95 disabled:opacity-50 disabled:hover:scale-100 transition-all duration-200"
                              >
                                {actionLoading === visit.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}
                                Check Out
                              </button>
                            </>
                          )}
                          {visit.badge && (
                            <>
                              <button
                                onClick={() => setSelectedBadge(visit.badge!)}
                                className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#0B3D20]/10 px-3 py-1.5 text-xs font-medium text-[#0B3D20] transition-colors hover:bg-[#0B3D20]/15"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                View Badge
                              </button>
                              {canManageBadges && (
                                <>
                                  <button
                                    onClick={() => handlePrintBadge(visit.badge!.id)}
                                    className="inline-flex items-center gap-1.5 rounded-full bg-green-50 text-green-700 px-3 py-1.5 text-xs font-medium hover:bg-green-100"
                                  >
                                    <Printer className="h-3.5 w-3.5" />
                                    Print
                                  </button>
                                  <button
                                    onClick={() => handleReprintBadge(visit.badge!.id)}
                                    className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 text-amber-700 px-3 py-1.5 text-xs font-medium hover:bg-amber-100"
                                  >
                                    <RefreshCw className="h-3.5 w-3.5" />
                                    Reprint
                                  </button>
                                  <button
                                    onClick={() => handleCancelBadge(visit.badge!.id)}
                                    className="inline-flex items-center gap-1.5 rounded-full bg-red-50 text-red-700 px-3 py-1.5 text-xs font-medium hover:bg-red-100"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                    Cancel
                                  </button>
                                </>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {!error && !loading && filteredVisits.length === 0 && (
            <div className="py-12 text-center">
              <p className="text-gray-500">No visits found</p>
            </div>
          )}
        </section>
        )}

      {selectedBadge && (
        <VisitorBadge
          badge={selectedBadge}
          onClose={() => setSelectedBadge(null)}
          showActions={canManageBadges}
          onPrint={() => handlePrintBadge(selectedBadge.id)}
        />
      )}
    </PremiumPageShell>
  )
}


