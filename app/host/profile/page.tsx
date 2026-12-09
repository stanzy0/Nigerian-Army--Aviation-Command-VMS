'use client'

import { NaacLoader } from '@/components/ui/naac-loader'
import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { getCurrentUser, type UserRole } from '@/lib/auth-client'
import {
  ArrowLeft,
  AlertCircle,
  BarChart3,
  Building2,
  CheckCircle2,
  LayoutDashboard,
  Mail,
  Phone,
  Save,
  User,
  Users,
} from 'lucide-react'
import PremiumHeader from '@/components/dashboard/premium/PremiumHeader'
import PremiumSidebar, { type NavSection } from '@/components/dashboard/premium/PremiumSidebar'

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

interface EmployeeProfile {
  id: string
  full_name: string
  email: string
  phone: string | null
  department: string
  office_location: string
  office_extension: string | null
  availability: string | null
}

export default function HostProfilePage() {
  const [userRole, setUserRole] = useState<UserRole>('Host Employee')
  const [userEmail, setUserEmail] = useState('')
  const [userName, setUserName] = useState('')
  const [employeeId, setEmployeeId] = useState<string | null>(null)
  const [profile, setProfile] = useState<EmployeeProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const [form, setForm] = useState({
    phone: '',
    availability: '',
    office_extension: '',
  })

  const fetchProfile = useCallback(async () => {
    if (!employeeId) return
    setLoading(true)

    try {
      const { data, error } = await supabase
        .from('employees')
        .select('id, full_name, email, phone, department, office_location, office_extension, availability')
        .eq('id', employeeId)
        .single()

      if (error) {
        throw error
      }

      setProfile(data as EmployeeProfile)
      setForm({
        phone: data.phone || '',
        availability: data.availability || '',
        office_extension: data.office_extension || '',
      })
    } catch (err) {
      console.error('Error fetching profile:', err)
    } finally {
      setLoading(false)
    }
  }, [employeeId])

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
      setUserRole(user.role)
      setUserEmail(user.email || '')
      setUserName(user.full_name || '')

      if (user.role === 'Host Employee') {
        const { data: empData } = await supabase
          .from('employees')
          .select('id')
          .eq('user_id', user.id)
          .single()
        if (empData) {
          setEmployeeId(empData.id)
        } else {
          setLoading(false)
        }
      } else if (user.role === 'Admin') {
        setEmployeeId('admin')
      } else {
        window.location.href = '/unauthorized'
      }
    }

    checkAuth()
  }, [])

  useEffect(() => {
    if (!employeeId) return

    const timeoutId = window.setTimeout(() => {
      void fetchProfile()
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [employeeId, fetchProfile])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      const { error } = await supabase
        .from('employees')
        .update(form)
        .eq('id', employeeId)

      if (error) {
        throw error
      }

      setNotification({ type: 'success', message: 'Profile updated successfully' })
      fetchProfile()
    } catch (err) {
      setNotification({ type: 'error', message: err instanceof Error ? err.message : 'Failed to update profile' })
    } finally {
      setSaving(false)
    }
  }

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
        userName={profile?.full_name || userName}
        onLogout={handleSignOut}
        currentPath="/host/profile"
        navSections={HOST_NAV_SECTIONS}
        brandSubtitle="Host Workspace"
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <PremiumHeader
          userName={profile?.full_name || userName}
          userRole={userRole}
          filters={{ range: 'today' }}
          onFilterChange={() => {}}
          onExport={() => {}}
          exporting={false}
          onMenuToggle={() => setSidebarOpen(!sidebarOpen)}
          title="My Profile"
          subtitle="Manage your contact details and availability"
          showSearch={false}
          showExport={false}
          showSettings={false}
          showFilter={false}
        />

        <main className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-7xl space-y-6">
            <section className="relative flex flex-col gap-5 overflow-hidden rounded-[24px] border border-[#176B35]/50 bg-gradient-to-br from-[#0B3D20] via-[#124526] to-[#0B0F08] p-5 shadow-[0_12px_35px_rgba(0,0,0,0.28)] sm:flex-row sm:items-center sm:justify-between sm:p-7">
              <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border border-[#F59E0B]/10" />
              <div className="pointer-events-none absolute -right-2 -top-12 h-48 w-48 rounded-full border border-[#F59E0B]/10" />
              <div className="relative">
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[#F8D47A]">
                  <User className="h-3.5 w-3.5" />
                  Personnel profile
                </div>
                <h2 className="text-xl font-semibold text-white sm:text-2xl">Your account, in one place</h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-[#D3E3D0]">
                  Keep your contact information and availability current for visitor coordination.
                </p>
              </div>
              <Link
                href="/host"
                className="relative inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/15 focus:outline-none focus:ring-2 focus:ring-[#F59E0B]/60 sm:self-auto"
              >
                <ArrowLeft className="h-4 w-4" />
                Dashboard
              </Link>
            </section>

            {notification && (
              <div
                role={notification.type === 'error' ? 'alert' : 'status'}
                className={`flex items-center gap-3 rounded-xl border p-4 text-sm ${
                  notification.type === 'success'
                    ? 'border-[#176B35]/50 bg-[#0B3D20]/40 text-[#D3E3D0]'
                    : 'border-red-500/30 bg-red-950/40 text-red-200'
                }`}
              >
                {notification.type === 'success' ? <CheckCircle2 className="h-5 w-5 shrink-0" /> : <AlertCircle className="h-5 w-5 shrink-0" />}
                {notification.message}
              </div>
            )}

            {loading ? (
              <section className="flex min-h-64 items-center justify-center rounded-[24px] border border-[rgba(85,107,47,0.35)] bg-[#10150D]">
                <div className="flex items-center gap-3 text-sm text-[#9A9F87]">
                  <NaacLoader className="h-5 w-5 text-[#F59E0B]" />
                  Loading your profile...
                </div>
              </section>
            ) : !employeeId || !profile ? (
              <section className="rounded-[24px] border border-[rgba(85,107,47,0.35)] bg-[#10150D] p-6 text-center sm:p-10">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F59E0B]/25 bg-[#F59E0B]/10 text-[#F8D47A]">
                  <User className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-lg font-semibold text-[#F5F5DC]">Profile unavailable</h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#9A9F87]">
                  We couldn’t find an employee profile linked to this account. Contact an administrator for help.
                </p>
              </section>
            ) : (
              <div className="grid gap-6 lg:grid-cols-[minmax(260px,0.8fr)_minmax(0,1.4fr)]">
                <section className="h-fit overflow-hidden rounded-[24px] border border-[rgba(85,107,47,0.35)] bg-[#10150D] shadow-[0_12px_35px_rgba(0,0,0,0.18)]">
                  <div className="h-24 bg-gradient-to-r from-[#0B3D20] via-[#176B35] to-[#C8A646]/60" />
                  <div className="-mt-10 px-5 pb-5 sm:px-6 sm:pb-6">
                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-[#10150D] bg-gradient-to-br from-[#C8A646] to-[#F59E0B] text-3xl font-bold text-[#10150D] shadow-lg">
                      {(profile.full_name || 'H').trim().charAt(0).toUpperCase()}
                    </div>
                    <h2 className="mt-4 text-xl font-semibold text-[#F5F5DC]">{profile.full_name || 'Host Employee'}</h2>
                    <p className="mt-1 break-all text-sm text-[#9A9F87]">{profile.email}</p>

                    <div className="mt-5 space-y-3 border-t border-[rgba(85,107,47,0.35)] pt-5">
                      <div className="flex items-start gap-3">
                        <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#C8A646]" />
                        <div>
                          <p className="text-xs font-medium uppercase tracking-wide text-[#6B705A]">Department</p>
                          <p className="mt-1 text-sm text-[#F5F5DC]">{profile.department || 'Not specified'}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#C8A646]" />
                        <div>
                          <p className="text-xs font-medium uppercase tracking-wide text-[#6B705A]">Office location</p>
                          <p className="mt-1 text-sm text-[#F5F5DC]">{profile.office_location || 'Not specified'}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#C8A646]" />
                        <div className="min-w-0">
                          <p className="text-xs font-medium uppercase tracking-wide text-[#6B705A]">Work email</p>
                          <p className="mt-1 break-all text-sm text-[#F5F5DC]">{profile.email}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                <section className="overflow-hidden rounded-[24px] border border-[rgba(85,107,47,0.35)] bg-[#10150D] shadow-[0_12px_35px_rgba(0,0,0,0.18)]">
                  <div className="border-b border-[rgba(85,107,47,0.35)] px-5 py-5 sm:px-6">
                    <h2 className="text-lg font-semibold text-[#F5F5DC]">Contact & availability</h2>
                    <p className="mt-1 text-sm text-[#9A9F87]">Update the details visitors and staff use to reach you.</p>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-6 p-5 sm:p-6">
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <label htmlFor="host-phone" className="mb-2 block text-sm font-medium text-[#D3E3D0]">Phone number</label>
                        <div className="relative">
                          <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A9F87]" />
                          <input
                            id="host-phone"
                            type="tel"
                            autoComplete="tel"
                            value={form.phone}
                            onChange={(e) => setForm({ ...form, phone: e.target.value })}
                            className="min-h-11 w-full rounded-xl border border-[rgba(85,107,47,0.45)] bg-[#0B0F08] py-2.5 pl-10 pr-3 text-sm text-[#F5F5DC] placeholder-[#6B705A] transition-colors focus:border-[#C8A646] focus:outline-none focus:ring-2 focus:ring-[#C8A646]/20"
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="host-extension" className="mb-2 block text-sm font-medium text-[#D3E3D0]">Office extension</label>
                        <input
                          id="host-extension"
                          type="text"
                          value={form.office_extension}
                          onChange={(e) => setForm({ ...form, office_extension: e.target.value })}
                          className="min-h-11 w-full rounded-xl border border-[rgba(85,107,47,0.45)] bg-[#0B0F08] px-3 py-2.5 text-sm text-[#F5F5DC] placeholder-[#6B705A] transition-colors focus:border-[#C8A646] focus:outline-none focus:ring-2 focus:ring-[#C8A646]/20"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="host-availability" className="mb-2 block text-sm font-medium text-[#D3E3D0]">Availability</label>
                        <textarea
                          id="host-availability"
                          value={form.availability}
                          onChange={(e) => setForm({ ...form, availability: e.target.value })}
                          rows={4}
                          placeholder="For example: Monday-Friday, 9:00 AM-5:00 PM"
                          className="w-full resize-y rounded-xl border border-[rgba(85,107,47,0.45)] bg-[#0B0F08] px-3 py-3 text-sm leading-6 text-[#F5F5DC] placeholder-[#6B705A] transition-colors focus:border-[#C8A646] focus:outline-none focus:ring-2 focus:ring-[#C8A646]/20"
                        />
                        <p className="mt-2 text-xs text-[#6B705A]">Share the hours when visitors can expect to reach you.</p>
                      </div>
                    </div>

                    <div className="flex justify-end border-t border-[rgba(85,107,47,0.25)] pt-5">
                      <button
                        type="submit"
                        disabled={saving}
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-2.5 text-sm font-semibold text-[#10150D] transition-colors hover:bg-[#F8C65A] focus:outline-none focus:ring-2 focus:ring-[#F59E0B]/60 focus:ring-offset-2 focus:ring-offset-[#10150D] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {saving ? <NaacLoader className="h-4 w-4" /> : <Save className="h-4 w-4" />}
                        {saving ? 'Saving changes…' : 'Save changes'}
                      </button>
                    </div>
                  </form>
                </section>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}


