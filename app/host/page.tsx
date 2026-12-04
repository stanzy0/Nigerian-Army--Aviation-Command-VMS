'use client'

import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { getCurrentUser, PERMISSIONS, UserRole } from '@/lib/auth-client'
import { logAuditAction } from '@/lib/client/audit'
import { getAuthHeaders } from '@/lib/client/api'
import {
  Users,
  Clock,
  CheckCircle,
  FileText,
  Plus,
  Bell,
  Loader2,
  RefreshCw,
  AlertTriangle,
  Timer,
  MessageSquare,
  X,
  Mail,
  LayoutDashboard,
  User,
  BarChart3,
  XCircle,
} from 'lucide-react'
import { generateVisitQRCode } from '@/lib/qrcode'
import InvitationForm from '@/components/InvitationForm'
import { NaacStatusButton } from '@/components/ui/naac-status-button'
import PremiumSidebar, { type NavSection } from '@/components/dashboard/premium/PremiumSidebar'
import PremiumHeader from '@/components/dashboard/premium/PremiumHeader'
import PremiumStatCard, { type CardColor } from '@/components/dashboard/premium/PremiumStatCard'

interface Employee {
  id: string
  full_name: string
  department: string
  office_location: string
}

interface Visitor {
  id: string
  full_name: string
  email: string
  phone: string
  visitor_organization: string | null
  photo_url: string | null
}

interface Visit {
  id: string
  visitor_id: string
  employee_id: string
  purpose: string
  status: string
  check_in_time: string | null
  check_out_time: string | null
  created_at: string
  visitor: Visitor | null
  employee: Employee | null
}

interface Stats {
  visitorsToday: number
  waiting: number
  atReception: number
  completedThisWeek: number
  pendingApprovals: number
  onSite: number
  avgDuration: string
}

interface WatchlistHit {
  full_name: string
  category: string
  reason?: string | null
}

const HOST_NAV_SECTIONS: NavSection[] = [
  {
    title: 'MY WORKSPACE',
    items: [
      { label: 'Dashboard', icon: LayoutDashboard, href: '/host', permission: 'host' },
      { label: 'My Visitors', icon: Users, href: '/host/visitors', permission: 'view-visitors' },
      { label: 'Invitations', icon: Mail, href: '/host/invitations', permission: 'invitations' },
      { label: 'Reports', icon: BarChart3, href: '/host/reports', permission: 'reports' },
      { label: 'Profile', icon: User, href: '/host/profile', permission: 'host' },
    ],
  },
]

export default function HostPortalPage() {
  const [userRole, setUserRole] = useState<UserRole>('Receptionist')
  const [userEmail, setUserEmail] = useState('')
  const [userName, setUserName] = useState('')
  const [employeeId, setEmployeeId] = useState<string | null>(null)
  const [employee, setEmployee] = useState<Employee | null>(null)
  const [visits, setVisits] = useState<Visit[]>([])
  const [pendingVisitors, setPendingVisitors] = useState<Visit[]>([])
  const [waitingVisitors, setWaitingVisitors] = useState<Visit[]>([])
  const [stats, setStats] = useState<Stats>({
    visitorsToday: 0,
    waiting: 0,
    atReception: 0,
    completedThisWeek: 0,
    pendingApprovals: 0,
    onSite: 0,
    avgDuration: '0 min',
  })
  const [loading, setLoading] = useState(true)
  const [authChecking, setAuthChecking] = useState(true)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [rejectingVisitId, setRejectingVisitId] = useState<string | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [showPreRegister, setShowPreRegister] = useState(false)
  const [showInviteVisitor, setShowInviteVisitor] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [inviteLoading, setInviteLoading] = useState(false)
  const [preRegisterData, setPreRegisterData] = useState({
    full_name: '',
    email: '',
    phone: '',
    visitor_organization: '',
    purpose: '',
    vehicle_type: '',
    registration_number: '',
    id_number: '',
  })
  const [watchlistHit, setWatchlistHit] = useState<WatchlistHit | null>(null)
  const [showWatchlistWarning, setShowWatchlistWarning] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const realtimeChannel = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const accessScope = useRef<{ role: UserRole; employeeId: string | null }>({
    role: 'Receptionist',
    employeeId: null,
  })

  const fetchData = async () => {
    const { role, employeeId: scopedEmployeeId } = accessScope.current
    if (!scopedEmployeeId && role === 'Host Employee') return

    const now = new Date()
    const todayStart = new Date(now)
    todayStart.setHours(0, 0, 0, 0)
    const tomorrowStart = new Date(todayStart)
    tomorrowStart.setDate(tomorrowStart.getDate() + 1)
    const weekStart = new Date(todayStart)
    weekStart.setDate(weekStart.getDate() - 7)

    try {
      const createVisitQuery = () => {
        let query = supabase
          .from('visits')
          .select('*, visitor:visitors(*)')
          .order('created_at', { ascending: false })

        if (role === 'Host Employee' && scopedEmployeeId) {
          query = query.eq('employee_id', scopedEmployeeId)
        }

        return query
      }

      const createTodayCountQuery = () => {
        let query = supabase
          .from('visits')
          .select('id', { count: 'exact', head: true })
          .gte('created_at', todayStart.toISOString())
          .lt('created_at', tomorrowStart.toISOString())

        if (role === 'Host Employee' && scopedEmployeeId) {
          query = query.eq('employee_id', scopedEmployeeId)
        }

        return query
      }

      const [visitRes, todayRes, completedRes, pendingRes, waitingRes] = await Promise.all([
        createVisitQuery(),
        createTodayCountQuery(),
        createVisitQuery().gte('created_at', weekStart.toISOString()).eq('status', 'checked_out'),
        createVisitQuery().eq('status', 'pending'),
        createVisitQuery().eq('status', 'checked_in'),
      ])

      const queryFailure = [
        { name: 'visitor history', error: visitRes.error },
        { name: 'today visitor count', error: todayRes.error },
        { name: 'completed visits', error: completedRes.error },
        { name: 'pending approvals', error: pendingRes.error },
        { name: 'waiting visitors', error: waitingRes.error },
      ].find((result) => result.error)
      if (queryFailure?.error) {
        throw new Error(`The ${queryFailure.name} request failed: ${queryFailure.error.message}`)
      }

      const visitsData = visitRes.data || []
      setVisits(visitsData)

      setPendingVisitors(pendingRes.data || [])
      const waiting = (waitingRes.data || []).filter(v => !v.check_out_time)
      setWaitingVisitors(waiting)

      let totalDuration = 0
      let durationCount = 0
      visitsData.forEach(v => {
        if (v.check_in_time && v.check_out_time) {
          const mins = (new Date(v.check_out_time).getTime() - new Date(v.check_in_time).getTime()) / (1000 * 60)
          totalDuration += mins
          durationCount++
        }
      })
      const avgMin = durationCount > 0 ? Math.round(totalDuration / durationCount) : 0

      setStats({
        visitorsToday: todayRes.count ?? 0,
        waiting: waiting.length,
        atReception: (waitingRes.data || []).filter(v => !v.check_out_time).length,
        completedThisWeek: (completedRes.data || []).length,
        pendingApprovals: (pendingRes.data || []).length,
        onSite: (waitingRes.data || []).filter(v => !v.check_out_time).length,
        avgDuration: `${avgMin} min`,
      })
    } catch (err) {
      console.error(
        'Error fetching host data:',
        err instanceof Error ? err.message : JSON.stringify(err),
      )
    } finally {
      setLoading(false)
    }
  }

  const setupRealtime = () => {
    if (realtimeChannel.current) {
      supabase.removeChannel(realtimeChannel.current)
    }

    realtimeChannel.current = supabase
      .channel('host-portal-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'visits' }, () => fetchData())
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
      if (!PERMISSIONS[user.role]?.includes('host')) {
        window.location.href = '/unauthorized'
        return
      }
      setUserRole(user.role)
      setUserEmail(user.email)
      setUserName(user.full_name || user.email.split('@')[0])

      let assignedEmployeeId: string | null = null
      if (user.role === 'Host Employee') {
        const { data: empData } = await supabase
          .from('employees')
          .select('*')
          .eq('user_id', user.id)
          .single()
        if (empData) {
          setEmployee(empData)
          setEmployeeId(empData.id)
          assignedEmployeeId = empData.id
        } else {
          accessScope.current = { role: user.role, employeeId: null }
          setNotification({
            type: 'error',
            message: 'Your account is not linked to an employee profile. Contact an administrator.',
          })
          setAuthChecking(false)
          setLoading(false)
          return
        }
      }

      accessScope.current = { role: user.role, employeeId: assignedEmployeeId }
      setAuthChecking(false)
      fetchData()
      setupRealtime()
    }
    checkAuth()

    const pollInterval = setInterval(() => {
      fetchData()
    }, 10000)

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        fetchData()
      }
    }
    const onFocus = () => {
      fetchData()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onFocus)

    return () => {
      if (realtimeChannel.current) {
        supabase.removeChannel(realtimeChannel.current)
      }
      clearInterval(pollInterval)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onFocus)
    }
  }, [])

  const handlePendingVisitAction = async (visit: Visit, action: 'approve' | 'reject') => {
    if (!employeeId) {
      showNotification('error', 'Your employee profile could not be verified.')
      return
    }

    if (action === 'reject' && !rejectReason.trim()) {
      showNotification('error', 'Please provide a reason for declining this visit.')
      return
    }

    setActionLoading(visit.id)
    try {
      const res = await fetch('/api/host/visitors', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-employee-id': employeeId,
        },
        body: JSON.stringify({
          visitId: visit.id,
          action,
          ...(action === 'reject' ? { reason: rejectReason.trim() } : {}),
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) {
        showNotification('error', json.message || `Failed to ${action} visitor`)
      } else {
        showNotification('success', action === 'approve' ? 'Visit accepted' : 'Visit declined')
        setRejectingVisitId(null)
        setRejectReason('')
        await fetchData()
      }
    } catch {
      showNotification('error', `Failed to ${action} visitor`)
    } finally {
      setActionLoading(null)
    }
  }

  const handleRequestAssistance = async (visit: Visit) => {
    try {
      const authHeaders = await getAuthHeaders()
      const res = await fetch('/api/host/assistance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          visitId: visit.id,
          hostName: employee?.full_name || 'Host',
          visitorName: visit.visitor?.full_name || 'Unknown',
        }),
      })
      const result = await res.json().catch(() => ({ success: false }))
      if (!res.ok || !result.success) {
        showNotification('error', result.error || 'Failed to send notification')
      } else {
        logAuditAction('Host Requested Assistance', 'visit', visit.id, `Assistance requested for ${visit.visitor?.full_name}`)
        showNotification('success', 'Reception has been notified')
      }
    } catch {
      showNotification('error', 'Failed to send notification')
    }
  }

  const handlePreRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)

    const user = await getCurrentUser()
    if (!user || !employeeId) return

    const hit = await checkWatchlist(preRegisterData)
    if (hit) {
      setShowWatchlistWarning(true)
      setSubmitting(false)
      return
    }

    const { data: visitorData, error: visitorError } = await supabase
      .from('visitors')
      .insert([
        {
          full_name: preRegisterData.full_name,
          email: preRegisterData.email,
          phone: preRegisterData.phone,
          visitor_organization: preRegisterData.visitor_organization,
          photo_url: null,
        },
      ])
      .select()

    if (visitorError) {
      showNotification('error', visitorError.message)
      setSubmitting(false)
      return
    }

    const { data: visitData, error: visitError } = await supabase
      .from('visits')
      .insert([
        {
          visitor_id: visitorData![0].id,
          employee_id: employeeId,
          purpose: preRegisterData.purpose,
          status: 'approved',
        },
      ])
      .select()

    if (visitError) {
      showNotification('error', visitError.message)
    } else {
      await generateVisitQRCode(visitData![0].id)
      logAuditAction('Host Pre-Registered Visitor', 'visit', visitData![0].id, `Host pre-registered ${preRegisterData.full_name}`)
      showNotification('success', 'Visitor pre-registered successfully')
      setShowPreRegister(false)
      setPreRegisterData({
        full_name: '',
        email: '',
        phone: '',
        visitor_organization: '',
        purpose: '',
        vehicle_type: '',
        registration_number: '',
        id_number: '',
      })
      fetchData()
    }
    setSubmitting(false)
  }

  const handleInviteVisitor = async (data: {
    visitor_name: string
    visitor_email: string
    visitor_phone: string
    visitor_organization: string
    purpose: string
    expected_date: string
    expected_time: string
    vehicle_required: boolean
    number_of_visitors: number
    notes: string
  }) => {
    setInviteLoading(true)
    try {
      const user = await getCurrentUser()
      if (!user || !employeeId) return

      const res = await fetch('/api/invitations', {
        method: 'POST',
        headers: await getAuthHeaders(),
        body: JSON.stringify({
          ...data,
          host_employee_id: employeeId,
        }),
      })

      const result = await res.json()

      if (!res.ok) {
        throw new Error(result.error || 'Failed to send invitation')
      }

      await logAuditAction('Invitation Sent', 'invitation', result.data.id, `Invitation sent to ${data.visitor_name} for ${data.expected_date}`)
      showNotification('success', `Invitation sent to ${data.visitor_email}`)
      setShowInviteVisitor(false)
      fetchData()
    } catch (error) {
      showNotification('error', error instanceof Error ? error.message : 'Failed to send invitation')
    } finally {
      setInviteLoading(false)
    }
  }

  const checkWatchlist = async (data: typeof preRegisterData): Promise<boolean> => {
    const { data: hit } = await supabase
      .from('visitor_watchlist')
      .select('*')
      .eq('status', 'Active')
      .or(`full_name.ilike.%${data.full_name}%,phone.ilike.%${data.phone}%,email.ilike.%${data.email}%`)
      .maybeSingle()

    if (hit) {
      setWatchlistHit(hit)
      return true
    }
    return false
  }

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), 3000)
  }

  if (authChecking) {
    return (
      <div className="flex h-screen bg-[#0B3D20] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#F59E0B]" />
      </div>
    )
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B3D20] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#F59E0B]" />
      </div>
    )
  }

  const canEdit = userRole === 'Admin' || userRole === 'Receptionist'
  const matchesSearch = (visit: Visit) => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return true
    return [
      visit.visitor?.full_name,
      visit.visitor?.email,
      visit.visitor?.visitor_organization,
      visit.purpose,
    ].some((value) => value?.toLowerCase().includes(query))
  }
  const actionableVisitors = [...pendingVisitors, ...waitingVisitors]
    .filter(matchesSearch)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  const filteredVisits = visits.filter(matchesSearch).slice(0, 20)
  const canManageVisitApprovals = userRole === 'Host Employee' || (userRole === 'Admin' && Boolean(employeeId))
  const dashboardStats: { title: string; value: string; icon: typeof Users; color: CardColor }[] = [
    { title: 'Visitors Today', value: stats.visitorsToday.toString(), icon: Users, color: 'army' },
    { title: 'Waiting Visitors', value: stats.waiting.toString(), icon: Timer, color: 'gold' },
    { title: 'Pending Approvals', value: stats.pendingApprovals.toString(), icon: Clock, color: 'olive' },
    { title: 'Completed This Week', value: stats.completedThisWeek.toString(), icon: CheckCircle, color: 'olive-light' },
    { title: 'Average Visit', value: stats.avgDuration, icon: RefreshCw, color: 'gray' },
  ]
  const handleSignOut = async () => {
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  return (
    <div className="flex min-h-screen bg-dashboard-bg lg:h-screen">
      <PremiumSidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        userRole={userRole}
        userEmail={userEmail}
        userName={employee?.full_name || userName}
        onLogout={handleSignOut}
        currentPath="/host"
        navSections={HOST_NAV_SECTIONS}
        brandSubtitle="Host Workspace"
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <PremiumHeader
          userName={employee?.full_name || userName}
          userRole={userRole}
          filters={{ range: 'today' }}
          onFilterChange={() => {}}
          onExport={() => {}}
          exporting={false}
          onMenuToggle={() => setSidebarOpen(!sidebarOpen)}
          title="Host Employee Dashboard"
          subtitle={employee?.department || 'Visitor operations'}
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          showExport={false}
          showSettings={false}
          showFilter={false}
        />

        <main className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-7xl space-y-6">
            {notification && (
              <div className={`rounded-xl p-4 text-sm shadow-lg ${notification.type === 'success' ? 'bg-green-600 text-white' : 'bg-red-600 text-white'}`}>
                {notification.message}
              </div>
            )}

            <section className="relative flex flex-col gap-5 overflow-hidden rounded-[24px] border border-[#176B35]/50 bg-gradient-to-br from-[#0B3D20] via-[#124526] to-[#0B0F08] p-5 shadow-[0_12px_35px_rgba(0,0,0,0.28)] sm:p-7 lg:flex-row lg:items-center lg:justify-between">
              <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border border-[#F59E0B]/10" />
              <div className="pointer-events-none absolute -right-2 -top-12 h-48 w-48 rounded-full border border-[#F59E0B]/10" />
              <div className="relative">
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[#F8D47A]">
                  <span className="h-2 w-2 rounded-full bg-[#F59E0B] shadow-[0_0_10px_rgba(245,158,11,0.8)]" />
                  Live overview
                </div>
                <h2 className="text-xl font-semibold text-white sm:text-2xl">Your visitor operations, at a glance</h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-[#D3E3D0]">
                  Track arrivals, pending approvals and recent visits from one workspace.
                </p>
                {employee?.department && (
                  <p className="mt-3 text-xs font-medium uppercase tracking-wider text-[#A9C7A2]">
                    {employee.department}{employee.office_location ? ` · ${employee.office_location}` : ''}
                  </p>
                )}
              </div>
              <div className="relative flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={fetchData}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/15 focus:outline-none focus:ring-2 focus:ring-[#F59E0B]/60"
                >
                  <RefreshCw className="h-4 w-4" />
                  Refresh
                </button>
                {canEdit && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowInviteVisitor(true)}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-semibold text-[#10150D] transition-colors hover:bg-[#F8C65A] focus:outline-none focus:ring-2 focus:ring-white/70"
                    >
                      <Mail className="h-4 w-4" />
                      Invite Visitor
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPreRegister(true)}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#F8D47A]/50 bg-transparent px-4 py-2.5 text-sm font-semibold text-[#F8D47A] transition-colors hover:bg-[#F59E0B]/10 focus:outline-none focus:ring-2 focus:ring-[#F59E0B]/60"
                    >
                      <Plus className="h-4 w-4" />
                      Pre-register
                    </button>
                  </>
                )}
              </div>
            </section>

            <section aria-label="Visitor statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {dashboardStats.map((stat, index) => (
                <PremiumStatCard key={stat.title} {...stat} index={index} />
              ))}
            </section>

            <div className="space-y-6">
          {/* Waiting Visitors */}
          <section className="overflow-hidden rounded-[20px] border border-gray-200/70 bg-white shadow-[0_10px_30px_rgba(0,0,0,0.12)]">
            <div className="flex flex-col gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-[#0B3D20]/10 p-2.5 text-[#0B3D20]">
                  <Bell className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Waiting Visitors</h2>
                  <p className="mt-0.5 text-sm text-gray-500">Review pending visits and follow up with checked-in visitors.</p>
                </div>
                <span className="rounded-full bg-[#0B3D20]/10 px-2.5 py-1 text-xs font-semibold text-[#0B3D20]">
                  {pendingVisitors.length + waitingVisitors.length}
                </span>
              </div>
            </div>
            {actionableVisitors.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50/80">
                      <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Visitor</th>
                      <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Purpose</th>
                      <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Status</th>
                      <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Time</th>
                      <th className="whitespace-nowrap px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {actionableVisitors.map((visit) => (
                      <tr key={visit.id} className="transition-colors hover:bg-[#F4F7F1]">
                        <td className="px-4 py-3 sm:px-5">
                          <div className="flex items-center gap-3">
                            {visit.visitor?.photo_url ? (
                              <img src={visit.visitor.photo_url} alt={visit.visitor.full_name} className="h-8 w-8 rounded-full object-cover" />
                            ) : (
                              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0B3D20]/10">
                                <span className="text-xs font-semibold text-[#0B3D20]">{visit.visitor?.full_name ? visit.visitor.full_name.charAt(0).toUpperCase() : ''}</span>
                              </div>
                            )}
                            <span className="font-medium text-gray-900">{visit.visitor?.full_name || '—'}</span>
                          </div>
                        </td>
                        <td className="max-w-md px-4 py-3 text-gray-600 sm:px-5">{visit.purpose || '—'}</td>
                        <td className="px-4 py-3 sm:px-5">
                          <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${
                            visit.status === 'pending'
                              ? 'border-amber-200 bg-amber-50 text-amber-800'
                              : 'border-green-200 bg-green-50 text-green-800'
                          }`}>
                            {visit.status === 'pending' ? 'Pending Approval' : 'Checked In'}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-gray-600 sm:px-5">
                          {new Date(visit.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                        </td>
                        <td className="px-4 py-3 sm:px-5">
                          <div className="flex items-center justify-end gap-2">
                            {visit.status === 'pending' && canManageVisitApprovals && (
                              <>
                                <NaacStatusButton
                                  variant="accept"
                                  onClick={() => handlePendingVisitAction(visit, 'approve')}
                                  disabled={actionLoading === visit.id}
                                  aria-label={`Accept ${visit.visitor?.full_name || 'visitor'}`}
                                  className="p-1.5 rounded-lg"
                                >
                                  {actionLoading === visit.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                                </NaacStatusButton>
                                <NaacStatusButton
                                  variant="decline"
                                  onClick={() => {
                                    setRejectingVisitId(rejectingVisitId === visit.id ? null : visit.id)
                                    setRejectReason('')
                                  }}
                                  disabled={actionLoading === visit.id}
                                  aria-label={`Decline ${visit.visitor?.full_name || 'visitor'}`}
                                  className="p-1.5 rounded-lg"
                                >
                                  <XCircle className="h-4 w-4" />
                                </NaacStatusButton>
                              </>
                            )}
                            {visit.status === 'checked_in' && (
                              <button
                                type="button"
                                onClick={() => handleRequestAssistance(visit)}
                                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[#D5DED2] px-3 py-2 text-xs font-semibold text-[#315638] transition-colors hover:bg-[#F3F8F1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3D20]/30"
                              >
                                <MessageSquare className="h-4 w-4" />
                                Request assistance
                              </button>
                            )}
                          </div>
                          {rejectingVisitId === visit.id && (
                            <div className="mt-3 min-w-64 space-y-2">
                              <label htmlFor={`decline-reason-${visit.id}`} className="block text-left text-xs font-semibold text-gray-700">
                                Reason for declining
                              </label>
                              <textarea
                                id={`decline-reason-${visit.id}`}
                                value={rejectReason}
                                onChange={(event) => setRejectReason(event.target.value)}
                                rows={2}
                                maxLength={1000}
                                required
                                placeholder="Enter a reason to share with the visitor"
                                className="w-full resize-y rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#0B3D20] focus:outline-none focus:ring-2 focus:ring-[#0B3D20]/15"
                                style={{ backgroundColor: '#ffffff', color: '#17251A' }}
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRejectingVisitId(null)
                                    setRejectReason('')
                                  }}
                                  className="min-h-9 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePendingVisitAction(visit, 'reject')}
                                  disabled={!rejectReason.trim() || actionLoading === visit.id}
                                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#B91C1C] to-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:from-[#DC2626] hover:to-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {actionLoading === visit.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                  Confirm decline
                                </button>
                              </div>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="px-6 py-12 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#0B3D20]/10 text-[#0B3D20]">
                  <CheckCircle className="h-6 w-6" />
                </div>
                <p className="font-medium text-gray-900">
                  {pendingVisitors.length + waitingVisitors.length > 0 ? 'No matching visitors' : 'You’re all caught up'}
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  {pendingVisitors.length + waitingVisitors.length > 0
                    ? 'Try another name, organization or visit purpose.'
                    : 'There are no pending approvals or checked-in visitors right now.'}
                </p>
              </div>
            )}
          </section>

          {/* Visitor History */}
          <section className="overflow-hidden rounded-[20px] border border-gray-200/70 bg-white shadow-[0_10px_30px_rgba(0,0,0,0.12)]">
            <div className="flex items-center justify-between gap-3 border-b border-gray-100 p-4 sm:p-5">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-[#F59E0B]/15 p-2.5 text-[#8A5A00]">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Visitor History</h2>
                  <p className="mt-0.5 text-sm text-gray-500">Your 20 most recent visitor records.</p>
                </div>
              </div>
              <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-600">
                {filteredVisits.length}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50/80">
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Visitor</th>
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Purpose</th>
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Date</th>
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Status</th>
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredVisits.map((visit) => (
                    <tr key={visit.id} className="transition-colors hover:bg-[#F4F7F1]">
                      <td className="px-4 py-3 sm:px-5">
                        <div className="flex items-center gap-3">
                          {visit.visitor?.photo_url ? (
                            <img src={visit.visitor.photo_url} alt={visit.visitor.full_name} className="h-8 w-8 rounded-full object-cover" />
                          ) : (
                            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0B3D20]/10">
                              <span className="text-xs font-semibold text-[#0B3D20]">{(visit.visitor?.full_name || '').charAt(0).toUpperCase()}</span>
                            </div>
                          )}
                          <span className="font-medium text-gray-900">{visit.visitor?.full_name || '—'}</span>
                        </div>
                      </td>
                        <td className="px-4 py-3 text-gray-600 sm:px-5">{visit.purpose || '—'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-gray-600 sm:px-5">
                          {visit.created_at ? new Date(visit.created_at).toLocaleDateString() : '—'}
                        </td>
                        <td className="px-4 py-3 sm:px-5">
                          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                            visit.status === 'checked_in' ? 'bg-green-100 text-green-800' :
                            visit.status === 'checked_out' ? 'bg-gray-100 text-gray-700' :
                            'bg-blue-100 text-blue-800'
                          }`}>
                            {visit.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-gray-600 sm:px-5">
                          {visit.check_in_time && visit.check_out_time
                            ? `${Math.round((new Date(visit.check_out_time).getTime() - new Date(visit.check_in_time).getTime()) / (1000 * 60))} min`
                            : visit.check_in_time ? 'In progress' : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {filteredVisits.length === 0 && (
                <div className="p-12 text-center">
                  <Users className="mx-auto mb-3 h-12 w-12 text-gray-300" />
                  <p className="text-gray-500">
                    {visits.length > 0 ? 'No visits match your search' : 'No visit history'}
                  </p>
                </div>
              )}
          </section>

            {/* Pre-Register Modal */}
            {showPreRegister && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                <div className="w-full max-w-2xl rounded-xl bg-[#0B3D20]/95 backdrop-blur-md shadow-xl max-h-[90vh] flex flex-col">
                  <div className="flex-shrink-0 flex items-center justify-between border-b border-[#0B3D20]/50 p-4">
                    <h2 className="text-lg font-semibold text-[#F5F5DC]">Pre-Register Visitor</h2>
                    <button onClick={() => setShowPreRegister(false)} className="p-1 rounded-md hover:bg-[#176B35]/20">
                      <X className="h-5 w-5 text-[#C9E4C4]" />
                    </button>
                  </div>

                  <form onSubmit={handlePreRegister} className="flex-1 overflow-y-auto">
                    <div className="p-4 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-[#C9E4C4] mb-1">Full Name *</label>
                          <input type="text" value={preRegisterData.full_name} onChange={(e) => setPreRegisterData({ ...preRegisterData, full_name: e.target.value })} required className="w-full rounded-lg border border-[#176B35]/50 bg-[#124526] px-3 py-2 text-white" />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-[#C9E4C4] mb-1">Email *</label>
                          <input type="email" value={preRegisterData.email} onChange={(e) => setPreRegisterData({ ...preRegisterData, email: e.target.value })} required className="w-full rounded-lg border border-[#176B35]/50 bg-[#124526] px-3 py-2 text-white" />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-[#C9E4C4] mb-1">Phone</label>
                          <input type="tel" value={preRegisterData.phone} onChange={(e) => setPreRegisterData({ ...preRegisterData, phone: e.target.value })} className="w-full rounded-lg border border-[#176B35]/50 bg-[#124526] px-3 py-2 text-white" />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-[#C9E4C4] mb-1">Organization</label>
                          <input type="text" value={preRegisterData.visitor_organization} onChange={(e) => setPreRegisterData({ ...preRegisterData, visitor_organization: e.target.value })} className="w-full rounded-lg border border-[#176B35]/50 bg-[#124526] px-3 py-2 text-white" />
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-[#C9E4C4] mb-1">Purpose *</label>
                        <textarea value={preRegisterData.purpose} onChange={(e) => setPreRegisterData({ ...preRegisterData, purpose: e.target.value })} required rows={2} className="w-full rounded-lg border border-[#176B35]/50 bg-[#124526] px-3 py-2 text-white" />
                      </div>
                      <div className="border-t border-[#0B3D20]/50 pt-4">
                        <p className="text-sm font-medium text-[#C9E4C4] mb-2">Vehicle Information (Optional)</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-[#C9E4C4] mb-1">Vehicle Type</label>
                            <select value={preRegisterData.vehicle_type} onChange={(e) => setPreRegisterData({ ...preRegisterData, vehicle_type: e.target.value })} className="w-full rounded-lg border border-[#176B35]/50 bg-[#124526] px-3 py-2 text-white">
                              <option value="">Select type</option>
                              {['Car', 'SUV', 'Truck', 'Bus', 'Motorcycle', 'Other'].map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-[#C9E4C4] mb-1">Registration Number</label>
                            <input type="text" value={preRegisterData.registration_number} onChange={(e) => setPreRegisterData({ ...preRegisterData, registration_number: e.target.value })} className="w-full rounded-lg border border-[#176B35]/50 bg-[#124526] px-3 py-2 text-white" />
                          </div>
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-[#C9E4C4] mb-1">ID Number</label>
                        <input type="text" value={preRegisterData.id_number} onChange={(e) => setPreRegisterData({ ...preRegisterData, id_number: e.target.value })} className="w-full rounded-lg border border-[#176B35]/50 bg-[#124526] px-3 py-2 text-white" />
                      </div>
                    </div>
                    <div className="border-t border-[#0B3D20]/50 p-4 flex justify-end gap-2">
                      <button type="button" onClick={() => setShowPreRegister(false)} className="rounded-lg border border-[#0B3D20]/50 px-4 py-2 text-sm font-medium text-[#C9E4C4] hover:bg-[#0B3D20]/10">Cancel</button>
                      <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 rounded-lg bg-[#176B35] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B3D20] disabled:opacity-50">
                        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
                        Pre-Register
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>

          {/* Invite Visitor Modal */}
          {showInviteVisitor && (
            <InvitationForm
              onSubmit={handleInviteVisitor}
              onClose={() => setShowInviteVisitor(false)}
              loading={inviteLoading}
            />
          )}

          {/* Watchlist Warning Modal */}
          {showWatchlistWarning && watchlistHit && (
            <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
              <div className="w-full max-w-md rounded-xl bg-[#10150D] shadow-2xl border-2 border-[#8B3A3A]">
                <div className="p-6 text-center border-b border-[#8B3A3A]/30 bg-[#8B3A3A]/20">
                  <AlertTriangle className="h-16 w-16 text-[#EF4444] mx-auto mb-3" />
                  <h2 className="text-2xl font-bold text-red-900">SECURITY ALERT</h2>
                  <p className="text-sm text-red-700 mt-2">This visitor appears on the Watchlist.</p>
                </div>

                <div className="p-6 space-y-4">
                  <div>
                    <span className="text-xs font-medium text-[#C9E4C4] uppercase">Name</span>
                    <p className="text-sm font-semibold text-[#F5F5DC]">{watchlistHit.full_name}</p>
                  </div>
                  <div>
                    <span className="text-xs font-medium text-[#C9E4C4] uppercase">Category</span>
                    <p className="text-sm text-[#F5F5DC]">{watchlistHit.category}</p>
                  </div>
                  {watchlistHit.reason && (
                    <div>
                      <span className="text-xs font-medium text-[#C9E4C4] uppercase">Reason</span>
                      <p className="text-sm text-[#F5F5DC]">{watchlistHit.reason}</p>
                    </div>
                  )}
                  <div className="flex gap-3 pt-4">
                    <button onClick={() => { setShowWatchlistWarning(false); setWatchlistHit(null) }} className="flex-1 rounded-lg border border-[#0B3D20]/50 px-4 py-2 text-sm font-medium text-[#C9E4C4] hover:bg-[#0B3D20]/10">Cancel Registration</button>
                    {(userRole === 'Admin' || userRole === 'Security') && (
                      <button onClick={() => { setShowWatchlistWarning(false); setWatchlistHit(null); document.querySelector('form')?.requestSubmit() }} className="flex-1 rounded-lg bg-[#8B3A3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C]">Override & Continue</button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
          </div>
        </main>
      </div>
    </div>
  )
}
