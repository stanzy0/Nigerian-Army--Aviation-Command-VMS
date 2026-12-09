 'use client'

import { NaacLoader } from '@/components/ui/naac-loader'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getCurrentUser, PERMISSIONS, type UserRole } from '@/lib/auth-client'
import { detailsToText, detailsToRole, formatDetailsDisplay } from '@/lib/audit/details'
import PremiumPageShell from '@/components/dashboard/premium/PremiumPageShell'

interface AuditLog {
  id: string
  action: string
  entity_type: string
  entity_id: string | null
  performed_by: string
  details: unknown
  created_at: string
}

interface AuditLogsResponse {
  success: boolean
  data: AuditLog[]
  pagination?: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [authChecking, setAuthChecking] = useState(true)
  const [userRole, setUserRole] = useState<UserRole>('Receptionist')
  const [userEmail, setUserEmail] = useState('')
  const [userName, setUserName] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [dateFilter, setDateFilter] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const date = params.get('date')
      if (date === 'today') {
        return new Date().toISOString().split('T')[0]
      }
    }
    return ''
  })
  const [eventTypeFilter, setEventTypeFilter] = useState('')
  const [userRoleFilter, setUserRoleFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalRecords, setTotalRecords] = useState(0)
  const realtimeChannel = useRef<ReturnType<typeof supabase.channel> | null>(null)

  const EVENT_TYPES = ['login_success', 'logout', 'login_failed', 'login_failed_invalid_credentials', 'login_failed_account_locked', 'Other']
  const USER_ROLES = ['Admin', 'Receptionist', 'Security', 'Commandant', 'Director', 'Host Employee', 'PA_TO_DIRECTOR', 'PA_TO_CI', 'PA_TO_COMMANDER']

  const fetchLogs = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set('page', String(page))
      params.set('limit', '50')

      if (searchTerm) params.set('search', searchTerm)
      if (eventTypeFilter) params.set('eventType', eventTypeFilter)
      if (userRoleFilter) params.set('userRole', userRoleFilter)
      if (dateFrom) params.set('dateFrom', dateFrom)
      if (dateTo) params.set('dateTo', dateTo)

      const res = await fetch(`/api/audit?${params.toString()}`, {
        credentials: 'include',
        cache: 'no-store',
      })

      if (res.ok) {
        const result = await res.json()
        if (result.success) {
          setLogs(result.data || [])
          setTotalPages(result.pagination?.totalPages || 1)
          setTotalRecords(result.pagination?.total || 0)
        }
      } else {
        console.error('Failed to fetch audit logs')
      }
    } catch (err) {
      console.error('Error fetching audit logs:', err)
    } finally {
      setLoading(false)
    }
  }

  const setupRealtime = () => {
    if (realtimeChannel.current) {
      supabase.removeChannel(realtimeChannel.current)
    }

    realtimeChannel.current = supabase
      .channel('audit-changes')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'audit_logs' },
        (payload) => {
          setLogs(prev => [payload.new as AuditLog, ...prev])
        }
      )
      .subscribe()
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
      if (!PERMISSIONS[user.role]?.includes('audit-logs')) {
        window.location.href = '/unauthorized'
        return
      }
      setUserRole(user.role)
      setUserEmail(user.email)
      setUserName(user.full_name || user.email.split('@')[0])
      setAuthChecking(false)
      fetchLogs()
      setupRealtime()
    }
    checkAuth()

    return () => {
      if (realtimeChannel.current) {
        supabase.removeChannel(realtimeChannel.current)
      }
    }
  }, [])

  useEffect(() => {
    if (!authChecking) {
      setTimeout(() => fetchLogs(), 0)
    }
  }, [dateFilter, eventTypeFilter, userRoleFilter, page])

  if (authChecking) {
    return (
      <div className="flex h-screen items-center justify-center bg-dashboard-bg">
        <NaacLoader className="h-8 w-8 text-[#F59E0B]" />
      </div>
    )
  }

  const filteredLogs = logs.filter(
    (log) =>
      log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.entity_type.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (log.entity_id || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.performed_by.toLowerCase().includes(searchTerm.toLowerCase()) ||
      detailsToText(log.details).toLowerCase().includes(searchTerm.toLowerCase())
  )

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setPage(newPage)
    }
  }

  return (
    <PremiumPageShell
      userRole={userRole}
      userEmail={userEmail}
      userName={userName}
      currentPath="/audit-logs"
      title="Audit Logs"
      subtitle="Review account and system activity"
      searchValue={searchTerm}
      onSearchChange={setSearchTerm}
      searchPlaceholder="Search audit logs..."
    >
        <section className="relative overflow-hidden rounded-[24px] border border-[#176B35]/50 bg-gradient-to-br from-[#0B3D20] via-[#124526] to-[#0B0F08] p-5 shadow-[0_12px_35px_rgba(0,0,0,0.28)] sm:p-7">
          <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border border-[#F59E0B]/10" />
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F8D47A]">System oversight</p>
          <h2 className="mt-2 text-xl font-semibold text-white sm:text-2xl">Audit activity</h2>
          <p className="mt-2 text-sm text-[#D3E3D0]">Search and filter the recorded actions across your system.</p>
        </section>

        <section className="rounded-[20px] border border-gray-200/70 bg-white p-4 shadow-[0_10px_30px_rgba(0,0,0,0.12)] sm:p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <select
                value={eventTypeFilter}
                onChange={(e) => setEventTypeFilter(e.target.value)}
                className="min-h-11 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 focus:border-[#176B35] focus:outline-none focus:ring-2 focus:ring-[#176B35]/20"
              >
                <option value="">All Event Types</option>
                {EVENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              <select
                value={userRoleFilter}
                onChange={(e) => setUserRoleFilter(e.target.value)}
                className="min-h-11 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 focus:border-[#176B35] focus:outline-none focus:ring-2 focus:ring-[#176B35]/20"
              >
                <option value="">All Roles</option>
                {USER_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="min-h-11 min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 focus:border-[#176B35] focus:outline-none focus:ring-2 focus:ring-[#176B35]/20"
                  placeholder="From"
                />
                <span className="text-sm text-gray-500">to</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="min-h-11 min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 focus:border-[#176B35] focus:outline-none focus:ring-2 focus:ring-[#176B35]/20"
                  placeholder="To"
                />
              </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-[20px] border border-gray-200/70 bg-white shadow-[0_10px_30px_rgba(0,0,0,0.12)]">
          <div className="border-b border-gray-100 p-4 sm:p-5">
            <h2 className="text-lg font-semibold text-gray-900">Audit records</h2>
            <p className="mt-1 text-sm text-gray-500">{totalRecords.toLocaleString()} total records</p>
          </div>
          <div className="overflow-x-auto">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <NaacLoader className="h-6 w-6 text-[#0B3D20]" />
              </div>
            ) : (
              <div>
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50/80">
                      <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Action</th>
                      <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Entity Type</th>
                      <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Entity ID</th>
                      <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Staff</th>
                      <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Role</th>
                      <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Date/Time</th>
                      <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredLogs.map((log) => (
                      <tr key={log.id} className="transition-colors hover:bg-[#F4F7F1]">
                        <td className="px-4 py-3 font-medium text-gray-900">{log.action}</td>
                        <td className="px-4 py-3 text-gray-600">{log.entity_type || '—'}</td>
                        <td className="px-4 py-3 text-gray-600">{log.entity_id || '—'}</td>
                        <td className="px-4 py-3 text-gray-600">{log.performed_by}</td>
                        <td className="px-4 py-3 text-gray-600">
                          <span className="rounded-full bg-[#0B3D20]/10 px-2 py-1 text-xs font-medium text-[#0B3D20]">
                            {detailsToRole(log.details)}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                          {log.created_at ? new Date(log.created_at).toLocaleString() : '—'}
                        </td>
                        <td className="px-4 py-3 text-gray-600">{formatDetailsDisplay(log.details)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between py-4">
              <p className="text-sm text-gray-600">
                Showing {((page - 1) * 50) + 1} to {Math.min(page * 50, totalRecords)} of {totalRecords} records
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => handlePageChange(page - 1)}
                  disabled={page === 1}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-gray-300 text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-3 py-1 text-sm text-gray-600">
                  Page {page} of {totalPages}
                </span>
                <button
                  onClick={() => handlePageChange(page + 1)}
                  disabled={page === totalPages}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-gray-300 text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {!loading && filteredLogs.length === 0 && (
            <div className="py-12 text-center">
              <p className="text-gray-500">No audit logs found</p>
            </div>
          )}
        </section>
    </PremiumPageShell>
  )
}