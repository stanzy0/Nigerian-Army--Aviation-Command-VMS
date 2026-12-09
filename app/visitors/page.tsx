'use client'

import { NaacLoader } from '@/components/ui/naac-loader'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { getCurrentUser, PERMISSIONS, type UserRole } from '@/lib/auth-client'
import { getAuthHeaders } from '@/lib/client/api'
import { Search, Plus, Trash2, Users, Building2 } from 'lucide-react'
import Link from 'next/link'
import PremiumPageShell from '@/components/dashboard/premium/PremiumPageShell'
import PremiumStatCard from '@/components/dashboard/premium/PremiumStatCard'

interface Visitor {
  id: string
  full_name: string
  email: string
  phone: string
  visitor_organization: string
  photo_url: string | null
  created_at: string
}

interface Employee {
  id: string
  full_name: string
  department: string
  office_location: string
  position: string
}

function getVisitStartDate(filter: 'today' | 'week' | 'month'): string {
  const now = Date.now()
  if (filter === 'today') return new Date(now).toISOString().split('T')[0]
  if (filter === 'week') return new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  return new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
}

export default function VisitorsPage() {
  const [visitors, setVisitors] = useState<Visitor[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [authChecking, setAuthChecking] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [userRole, setUserRole] = useState<UserRole>('Receptionist')
  const [userEmail, setUserEmail] = useState('')
  const [userName, setUserName] = useState('')
  const realtimeChannel = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const [dateFilter] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const date = params.get('date')
      if (date === 'today' || date === 'week' || date === 'month') {
        return date
      }
    }
    return ''
  })
  const [missingDocumentsFilter] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('missing_documents') === 'true'
    }
    return false
  })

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
      if (!PERMISSIONS[user.role]?.includes('visitors')) {
        window.location.href = '/unauthorized'
        return
      }
      setUserRole(user.role)
      setUserEmail(user.email)
      setUserName(user.full_name || user.email.split('@')[0])
      setAuthChecking(false)
      fetchVisitors()
      fetchEmployees()
      setupRealtime()
    }
    checkAuth()

    return () => {
      if (realtimeChannel.current) {
        supabase.removeChannel(realtimeChannel.current)
      }
    }
  }, [])

  function setupRealtime() {
    if (realtimeChannel.current) {
      supabase.removeChannel(realtimeChannel.current)
    }

    realtimeChannel.current = supabase
      .channel('visitors-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'visitors' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setVisitors(prev => [payload.new as Visitor, ...prev])
          } else if (payload.eventType === 'UPDATE') {
            setVisitors(prev => prev.map(v => v.id === (payload.new as Visitor).id ? payload.new as Visitor : v))
          } else if (payload.eventType === 'DELETE') {
            setVisitors(prev => prev.filter(v => v.id !== (payload.old as Visitor).id))
          }
        }
      )
      .subscribe()
  }

  async function fetchVisitors() {
    setLoading(true)
    setError(null)

    try {
      let query = supabase
        .from('visitors')
        .select('*')
        .order('created_at', { ascending: false })

      if (dateFilter === 'today' || dateFilter === 'week' || dateFilter === 'month') {
        const startDate = getVisitStartDate(dateFilter)
        const { data: visitData, error: visitError } = await supabase
          .from('visits')
          .select('visitor_id')
          .gte('created_at', startDate)

        if (visitError) {
          console.error('Failed to load visits for filter:', visitError)
        } else {
          const visitorIds = [...new Set((visitData || []).map((v) => v.visitor_id).filter(Boolean))]
          if (visitorIds.length > 0) {
            query = query.in('id', visitorIds)
          } else {
            setVisitors([])
            setLoading(false)
            return
          }
        }
      }

      const { data, error } = await query
      if (error) {
        console.error('Failed to load visitors:', error)
        setError(error.message)
        setLoading(false)
        return
      }

      setVisitors(data || [])

      if (missingDocumentsFilter) {
        const { data: allDocs } = await supabase
          .from('visitor_documents')
          .select('visitor_id')
        const docVisitors = new Set((allDocs || []).map(d => d.visitor_id).filter(Boolean))
        const missing = (data || []).filter(v => !docVisitors.has(v.id))
        setVisitors(missing)
      }

      setLoading(false)
    } catch (err) {
      console.error('Failed to load visitors:', err)
      setError(err instanceof Error ? err.message : 'Failed to load visitors')
      setLoading(false)
    }
  }

  async function fetchEmployees() {
    const { data, error } = await supabase
      .from('employees')
      .select('id, full_name, department, office_location, position')
      .order('full_name')
    if (error) {
      console.error('Failed to load employees:', error)
      setEmployees([])
      return
    }
    setEmployees(data ?? [])
  }

  function showNotification(type: 'success' | 'error', message: string) {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), 3000)
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Are you sure you want to delete ${name}? This action cannot be undone.`)) return

    setDeletingId(id)
    const res = await fetch(`/api/visitors/${id}?id=${id}`, {
      method: 'DELETE',
      headers: await getAuthHeaders(),
    })
    const result = await res.json().catch(() => ({ success: false }))
    if (!res.ok || !result.success) {
      showNotification('error', result.error || 'Failed to delete visitor')
    } else {
      showNotification('success', 'Visitor deleted successfully')
      setVisitors(prev => prev.filter(v => v.id !== id))
    }
    setDeletingId(null)
  }

  const filteredVisitors = visitors.filter(
    (v) =>
      v.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.visitor_organization.toLowerCase().includes(searchTerm.toLowerCase()),
  )

  if (authChecking) {
    return (
        <div className="flex h-screen items-center justify-center bg-dashboard-bg">
          <NaacLoader className="h-8 w-8 text-[#F59E0B]" />
      </div>
    )
  }

    const organizationCount = new Set(visitors.map((visitor) => visitor.visitor_organization).filter(Boolean)).size

    return (
      <PremiumPageShell
        userRole={userRole}
        userEmail={userEmail}
        userName={userName}
        currentPath="/visitors"
        title="Visitor Management"
        subtitle="Manage visitor profiles and registration history"
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search visitors..."
      >
          <section className="relative flex flex-col gap-5 overflow-hidden rounded-[24px] border border-[#176B35]/50 bg-gradient-to-br from-[#0B3D20] via-[#124526] to-[#0B0F08] p-5 shadow-[0_12px_35px_rgba(0,0,0,0.28)] sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border border-[#F59E0B]/10" />
            <div className="relative">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F8D47A]">Visitor operations</p>
              <h2 className="mt-2 text-xl font-semibold text-white sm:text-2xl">Visitor directory</h2>
              <p className="mt-2 text-sm text-[#D3E3D0]">Find visitor profiles and review their registration details.</p>
            </div>
            <Link
              href="/visitors/new"
              className="relative inline-flex min-h-11 items-center gap-2 self-start rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-semibold text-[#10150D] transition-colors hover:bg-[#F8C65A] focus:outline-none focus:ring-2 focus:ring-white/70"
            >
              <Plus className="h-4 w-4" />
              Register Visitor
            </Link>
          </section>

          <section aria-label="Visitor statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <PremiumStatCard title="Visitors" value={visitors.length} icon={Users} color="army" index={0} />
            <PremiumStatCard title="Organizations" value={organizationCount} icon={Building2} color="gold" index={1} />
          </section>

        {notification && (
          <div
            className={`rounded-lg p-4 text-sm ${notification.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}
          >
            {notification.message}
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
            <p className="text-sm font-medium text-red-800">Unable to load visitors.</p>
            <p className="text-xs text-red-600 mt-1">{error}</p>
            <button
              onClick={fetchVisitors}
              className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
            >
              <NaacLoader className="h-4 w-4" />
              Try Again
            </button>
          </div>
        )}

        {!error && (
          <section className="overflow-hidden rounded-[20px] border border-gray-200/70 bg-white shadow-[0_10px_30px_rgba(0,0,0,0.12)]">
            <div className="border-b border-gray-100 p-4 sm:p-5">
              <h2 className="text-lg font-semibold text-gray-900">Visitor records</h2>
              <p className="mt-1 text-sm text-gray-500">Showing {filteredVisitors.length} of {visitors.length} visitors</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50/80">
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Name</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Visitor Organization</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Created</th>
                    <th className="w-24 px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {loading ? (
                    <tr>
                      <td colSpan={4} className="py-12 text-center">
                        <NaacLoader className="mx-auto h-6 w-6 text-[#0B3D20]" />
                        <span className="sr-only">Loading visitors</span>
                      </td>
                    </tr>
                  ) : filteredVisitors.map((visitor) => (
                    <tr key={visitor.id} className="transition-colors hover:bg-[#F4F7F1]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {visitor.photo_url ? (
                            <img
                              src={visitor.photo_url}
                              alt={visitor.full_name}
                              className="h-10 w-10 rounded-full object-cover"
                            />
                          ) : (
                            <div className="h-10 w-10 rounded-full bg-gray-200 flex items-center justify-center">
                              <span className="text-xs text-gray-500">
                                {visitor.full_name.charAt(0).toUpperCase()}
                              </span>
                            </div>
                          )}
                          <span className="font-medium text-gray-900">
                             <a href={`/visitors/${visitor.id}`} className="transition-colors hover:text-[#0B3D20] hover:underline">
                                {visitor.full_name}
                              </a>
                           </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{visitor.visitor_organization || '—'}</td>
                      <td className="px-4 py-3 text-gray-600">
                        {visitor.created_at ? new Date(visitor.created_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <a href={`/visitors/${visitor.id}`} className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-[#0B3D20]/10 hover:text-[#0B3D20]" title="View" aria-label="View visitor">
                            <Search className="h-4 w-4" />
                          </a>
                          <button
                            onClick={() => handleDelete(visitor.id, visitor.full_name)}
                            disabled={deletingId === visitor.id}
                            className="flex h-9 w-9 items-center justify-center rounded-lg transition-colors hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-300"
                            title="Delete"
                          >
                            {deletingId === visitor.id ? <NaacLoader className="h-4 w-4" /> : <Trash2 className="h-4 w-4 text-red-600" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!loading && filteredVisitors.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-12 text-center text-sm text-gray-500">No visitors found</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
    </PremiumPageShell>
  )
}


