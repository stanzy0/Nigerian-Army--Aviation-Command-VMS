'use client'

import { NaacLoader } from '@/components/ui/naac-loader'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth-client'
import type { UserWithRole, UserRole } from '@/lib/auth-client'
import { logAuditAction } from '@/lib/client/audit'
import { getAuthHeaders } from '@/lib/client/api'
import { getCiEmployees, getDirectors, getCommanders } from '@/lib/client/employees'
import type { Employee } from '@/lib/types/employee'
import SearchableCombobox from '@/components/ui/SearchableCombobox'
import { Edit, Plus, ShieldCheck, Trash2, Users, UserCheck, UserRound, X, Key } from 'lucide-react'
import PremiumSidebar from '@/components/dashboard/premium/PremiumSidebar'
import PremiumHeader from '@/components/dashboard/premium/PremiumHeader'
import PremiumStatCard from '@/components/dashboard/premium/PremiumStatCard'

type UserWithHostAssignment = UserWithRole & { user_id: string; host_assignment?: { employee_id: string; full_name: string | null; position: string | null; department: string | null } | null }

const inputClasses = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 placeholder:text-gray-400 focus:border-[#176B35] focus:outline-none focus:ring-2 focus:ring-[#176B35]/20'
const selectClasses = 'rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:border-[#176B35] focus:outline-none focus:ring-2 focus:ring-[#176B35]/20'

export default function UsersPage() {
  const [users, setUsers] = useState<UserWithHostAssignment[]>([])
  const [loading, setLoading] = useState(true)
  const [authChecking, setAuthChecking] = useState(true)
  const [userRole, setUserRole] = useState<UserRole>('Receptionist')
  const [userEmail, setUserEmail] = useState('')
  const [userName, setUserName] = useState('')
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [roleFilter, setRoleFilter] = useState('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<UserWithHostAssignment | null>(null)
  const [formData, setFormData] = useState({ email: '', full_name: '', role: 'Receptionist' as UserRole, assigned_host_id: '' as string, assigned_director_id: '' as string })
  const [mustChangePassword, setMustChangePassword] = useState(true)
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [credentials, setCredentials] = useState<{ name: string; email: string; role: string; tempPassword: string; assignedHost?: string } | null>(null)
  const [resetPasswordUser, setResetPasswordUser] = useState<UserWithHostAssignment | null>(null)
  const [resetNewPassword, setResetNewPassword] = useState('')
  const [resetConfirmed, setResetConfirmed] = useState(false)
  const [resetSubmitting, setResetSubmitting] = useState(false)
  const [resetResult, setResetResult] = useState<{ email: string; tempPassword: string } | null>(null)
  const [ciEmployees, setCiEmployees] = useState<Employee[]>([])
  const [ciEmployeesLoading, setCiEmployeesLoading] = useState(false)
  const [directors, setDirectors] = useState<Employee[]>([])
  const [directorsLoading, setDirectorsLoading] = useState(false)
  const [commanders, setCommanders] = useState<Employee[]>([])
  const [commandersLoading, setCommandersLoading] = useState(false)
  const [hostAssignments, setHostAssignments] = useState<Record<string, { full_name: string | null; position: string | null; department: string | null }>>({})
  const realtimeChannel = useRef<ReturnType<typeof supabase.channel> | null>(null)

  const ciEmployeeOptions = ciEmployees.map(emp => ({
    value: emp.id,
    label: emp.full_name || 'Unnamed Employee',
    description: emp.position ? `${emp.position}${emp.department ? ' | ' + emp.department : ''}` : emp.department || undefined,
  }))

  const directorOptions = directors.map(emp => ({
    value: emp.id,
    label: emp.full_name || 'Unnamed Employee',
    description: emp.position ? `${emp.position}${emp.department ? ' | ' + emp.department : ''}` : emp.department || undefined,
  }))

  const commanderOptions = commanders.map(emp => ({
    value: emp.id,
    label: emp.full_name || 'Unnamed Employee',
    description: emp.position ? `${emp.position}${emp.department ? ' | ' + emp.department : ''}` : emp.department || undefined,
  }))

  function showNotification(type: 'success' | 'error', message: string) {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), 3000)
  }

  function setupRealtime() {
    if (realtimeChannel.current) {
      supabase.removeChannel(realtimeChannel.current)
    }

    realtimeChannel.current = supabase
      .channel('user-roles-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'user_roles' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setUsers(prev => [payload.new as UserWithHostAssignment, ...prev])
          } else if (payload.eventType === 'UPDATE') {
            setUsers(prev => prev.map(u => u.user_id === (payload.new as UserWithHostAssignment).user_id ? payload.new as UserWithHostAssignment : u))
          } else if (payload.eventType === 'DELETE') {
            setUsers(prev => prev.filter(u => u.user_id !== (payload.old as UserWithHostAssignment).user_id))
          }
        }
      )
      .subscribe()
  }

  async function fetchUsers() {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/users')
      if (!res.ok) {
        throw new Error(`Failed to fetch users: ${res.status}`)
      }
      const result = await res.json()
      if (result.success) {
        const usersData = result.data || []
        setUsers(usersData)
        const map: Record<string, { full_name: string | null; position: string | null; department: string | null }> = {}
        usersData.forEach((u: { user_id: string; host_assignment?: { full_name?: string; position?: string; department?: string } | null }) => {
          if (u.host_assignment) {
            map[u.user_id] = {
              full_name: u.host_assignment.full_name || null,
              position: u.host_assignment.position || null,
              department: u.host_assignment.department || null,
            }
          }
        })
        setHostAssignments(map)
      }
    } catch {
      showNotification('error', 'Failed to fetch users')
    }
    setLoading(false)
  }

  function validateForm(): boolean {
    const errors: Record<string, string> = {}

    if (!formData.email.trim()) {
      errors.email = 'Email is required'
    }

    if (!formData.full_name.trim()) {
      errors.full_name = 'Full Name is required'
    }

    if (!formData.role) {
      errors.role = 'Role is required'
    }

    if (formData.role === 'PA_TO_CI' && !formData.assigned_host_id) {
      errors.assigned_host_id = 'Please assign a CI for this PA user'
    }

    if ((formData.role === 'PA_TO_DIRECTOR' || formData.role === 'PA_TO_COMMANDER') && !formData.assigned_director_id) {
      errors.assigned_director_id = 'Please assign a Commander for this PA user'
    }

    setValidationErrors(errors)
    return Object.keys(errors).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setCredentials(null)

    if (!validateForm()) {
      return
    }

    setSubmitting(true)

    try {
      if (editingUser) {
        const res = await fetch(`/api/users/${editingUser.user_id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            role: formData.role,
            full_name: formData.full_name,
          }),
        })

        const data = await res.json()

        if (!res.ok) {
          showNotification('error', data.error || 'Failed to update user')
        } else {
          logAuditAction('User Updated', 'user', editingUser.user_id, `${formData.email} updated with ${formData.role} role`)
          showNotification('success', 'User updated successfully')
          setModalOpen(false)
          setEditingUser(null)
          resetForm()
          fetchUsers()
        }
      } else {
        const res = await fetch('/api/users/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: formData.email,
            full_name: formData.full_name,
            role: formData.role,
            must_change_password: mustChangePassword,
            assigned_host_id: formData.role === 'PA_TO_CI' ? formData.assigned_host_id || undefined : undefined,
            assigned_director_id: (formData.role === 'PA_TO_DIRECTOR' || formData.role === 'PA_TO_COMMANDER') ? formData.assigned_director_id || undefined : undefined,
          }),
        })

        const data = await res.json()

        if (!res.ok) {
          showNotification('error', data.error || 'Failed to create user')
        } else {
          const assignedHost = formData.role === 'PA_TO_CI'
            ? ciEmployees.find(e => e.id === formData.assigned_host_id)?.full_name
            : formData.role === 'PA_TO_DIRECTOR'
              ? directors.find(e => e.id === formData.assigned_director_id)?.full_name
              : undefined

          setCredentials({
            name: formData.full_name,
            email: formData.email,
            role: formData.role,
            tempPassword: data.temporary_password,
            assignedHost,
          })
          logAuditAction('User Created', 'user', data.user?.user_id || null, `Created user ${formData.email} with ${formData.role} role`)
          showNotification('success', 'User created successfully')
          fetchUsers()
        }
      }
    } catch {
      showNotification('error', 'An unexpected error occurred. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  function resetForm() {
    setFormData({ email: '', full_name: '', role: 'Receptionist', assigned_host_id: '', assigned_director_id: '' })
    setMustChangePassword(true)
    setValidationErrors({})
    setCredentials(null)
  }

  function handleEdit(user: UserWithHostAssignment) {
    const role = user.role
    if (!role) return
    setEditingUser(user)
    fetchCiEmployees()
    fetchDirectors()
    if (role === 'PA_TO_COMMANDER') {
      fetchCommanders()
    }

    const loadAssignment = async () => {
      try {
        const assignedEmployeeId = user.host_assignment?.employee_id || ''

        if (role === 'PA_TO_CI') {
          setFormData({
            email: user.email,
            full_name: user.full_name || '',
            role,
            assigned_host_id: assignedEmployeeId,
            assigned_director_id: '',
          })
        } else if (role === 'PA_TO_DIRECTOR' || role === 'PA_TO_COMMANDER') {
          setFormData({
            email: user.email,
            full_name: user.full_name || '',
            role,
            assigned_host_id: '',
            assigned_director_id: assignedEmployeeId,
          })
        } else {
          setFormData({ email: user.email, full_name: user.full_name || '', role, assigned_host_id: '', assigned_director_id: '' })
        }
      } catch {
        setFormData({ email: user.email, full_name: user.full_name || '', role, assigned_host_id: '', assigned_director_id: '' })
      }
    }

    loadAssignment()
    setModalOpen(true)
  }

  async function handleDelete(userId: string) {
    if (!confirm('Are you sure you want to remove this user assignment?')) return

    const userToDelete = users.find((u) => u.user_id === userId)

    try {
      const res = await fetch('/api/users/delete', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      })

       const data = await res.json()

       if (!res.ok) {
        showNotification('error', data.error || 'Failed to delete user')
      } else {
        logAuditAction('Role Removed', 'user', userId, `Role removed for ${userToDelete?.email}`)
        showNotification('success', 'User role removed successfully')
      }

       fetchUsers().then(() => {})
    } catch {
      showNotification('error', 'An unexpected error occurred. Please try again.')
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault()
    if (!resetPasswordUser) return
    if (!resetConfirmed) {
      showNotification('error', 'Please confirm the reset before continuing.')
      return
    }

    setResetSubmitting(true)
    try {
      const headers = await getAuthHeaders()
      const res = await fetch('/api/admin/users/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          user_id: resetPasswordUser.user_id,
          ...(resetNewPassword ? { new_password: resetNewPassword } : {}),
        }),
      })

      const result = await res.json().catch(() => ({}))

      if (!res.ok) {
        throw new Error(result.message || result.error || 'Failed to reset password')
      }

      const targetEmail = resetPasswordUser.email
      setResetPasswordUser(null)
      setResetNewPassword('')
      setResetConfirmed(false)

      if (result.temporary_password) {
        setResetResult({ email: targetEmail, tempPassword: result.temporary_password })
      } else {
        showNotification('success', 'Password reset successfully')
      }
    } catch (err) {
      showNotification('error', err instanceof Error ? err.message : 'Failed to reset password')
    } finally {
      setResetSubmitting(false)
    }
  }

  async function fetchCiEmployees() {
    setCiEmployeesLoading(true)
    try {
      const employees = await getCiEmployees()
      setCiEmployees(employees)
    } catch (err) {
      console.error('Failed to fetch CI employees:', err)
    } finally {
      setCiEmployeesLoading(false)
    }
  }

  async function fetchDirectors() {
    setDirectorsLoading(true)
    try {
      const directorList = await getDirectors()
      setDirectors(directorList)
    } catch (err) {
      console.error('Failed to fetch Director employees:', err)
    } finally {
      setDirectorsLoading(false)
    }
  }

  async function fetchCommanders() {
    setCommandersLoading(true)
    try {
      const commanderList = await getCommanders()
      setCommanders(commanderList)
    } catch (err) {
      console.error('Failed to fetch Commander employees:', err)
    } finally {
      setCommandersLoading(false)
    }
  }

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (u.full_name || '').toLowerCase().includes(searchTerm.toLowerCase())
    const matchesRole = roleFilter === 'all' || u.role === roleFilter
    return matchesSearch && matchesRole
  })

  useEffect(() => {
    const checkAuth = async () => {
      const user = await getCurrentUser()
      if (!user || !user.role) {
        window.location.href = '/unauthorized'
        return
      }
      if (user.role !== 'Admin') {
        window.location.href = '/unauthorized'
        return
      }
      setAuthChecking(false)
      setUserRole(user.role)
      setUserEmail(user.email)
      setUserName(user.full_name || user.email.split('@')[0])
      setCurrentUserId(user.id)
      fetchUsers()
      setupRealtime()
    }
    checkAuth()

    return () => {
      if (realtimeChannel.current) {
        supabase.removeChannel(realtimeChannel.current)
      }
    }
  }, [])

  if (authChecking) {
    return (
      <div className="flex h-screen items-center justify-center bg-dashboard-bg">
        <NaacLoader className="h-8 w-8 text-[#F59E0B]" />
      </div>
    )
  }

  const adminCount = users.filter((user) => user.role === 'Admin').length
  const hostCount = users.filter((user) => user.role === 'Host Employee').length
  const roleCount = new Set(users.map((user) => user.role).filter(Boolean)).size

  return (
    <div className="flex min-h-screen bg-dashboard-bg lg:h-screen">
      <PremiumSidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        userRole={userRole}
        userEmail={userEmail}
        userName={userName}
        onLogout={async () => {
          await supabase.auth.signOut()
          window.location.href = '/login'
        }}
        currentPath="/users"
        brandSubtitle="Administration"
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <PremiumHeader
          userName={userName}
          userRole={userRole}
          filters={{ range: 'today' }}
          onFilterChange={() => {}}
          onExport={() => {}}
          exporting={false}
          onMenuToggle={() => setSidebarOpen(!sidebarOpen)}
          title="User Management"
          subtitle="Manage accounts, roles and access"
          searchValue={searchTerm}
          onSearchChange={setSearchTerm}
          showExport={false}
          showSettings={false}
          showFilter={false}
        />
        <main className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-7xl space-y-6">
            <section className="relative flex flex-col gap-5 overflow-hidden rounded-[24px] border border-[#176B35]/50 bg-gradient-to-br from-[#0B3D20] via-[#124526] to-[#0B0F08] p-5 shadow-[0_12px_35px_rgba(0,0,0,0.28)] sm:p-7 lg:flex-row lg:items-center lg:justify-between">
              <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border border-[#F59E0B]/10" />
              <div className="relative">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F8D47A]">Access administration</p>
                <h2 className="mt-2 text-xl font-semibold text-white sm:text-2xl">Manage system users</h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-[#D3E3D0]">Review account roles and host assignments, and keep access up to date.</p>
              </div>
              <button
                onClick={() => {
                  setEditingUser(null)
                  resetForm()
                  setModalOpen(true)
                }}
                className="relative inline-flex min-h-11 items-center gap-2 self-start rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-semibold text-[#10150D] transition-colors hover:bg-[#F8C65A] focus:outline-none focus:ring-2 focus:ring-white/70 sm:self-auto"
              >
                <Plus className="h-4 w-4" />
                Add User
              </button>
            </section>

            <section aria-label="User statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <PremiumStatCard title="Total Users" value={users.length} icon={Users} color="army" index={0} />
              <PremiumStatCard title="Administrators" value={adminCount} icon={ShieldCheck} color="gold" index={1} />
              <PremiumStatCard title="Host Employees" value={hostCount} icon={UserCheck} color="olive" index={2} />
              <PremiumStatCard title="Roles in Use" value={roleCount} icon={UserRound} color="gray" index={3} />
            </section>

        {notification && (
          <div
            className={`rounded-lg p-4 text-sm ${
              notification.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
            }`}
          >
            {notification.message}
          </div>
        )}

        <section className="overflow-hidden rounded-[20px] border border-gray-200/70 bg-white shadow-[0_10px_30px_rgba(0,0,0,0.12)]">
          <div className="flex flex-col gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">User accounts</h2>
              <p className="mt-1 text-sm text-gray-500">Showing {filteredUsers.length} of {users.length} accounts</p>
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className={selectClasses}
              aria-label="Filter users by role"
            >
              <option value="all">All Roles</option>
              <option value="Admin">Admin</option>
              <option value="Receptionist">Receptionist</option>
              <option value="Security">Security</option>
              <option value="Host Employee">Host Employee</option>
              <option value="PA_TO_DIRECTOR">PA to Director</option>
              <option value="PA_TO_COMMANDER">PA to Commander</option>
              <option value="PA_TO_CI">PA to CI</option>
            </select>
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
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Name</th>
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Email</th>
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Role</th>
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Assigned Host</th>
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Created</th>
                    <th className="w-24 px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Actions</th>
                     </tr>
                   </thead>
                   <tbody className="divide-y divide-gray-100">
                     {filteredUsers.map((user) => {
                       const hostAssignment = hostAssignments[user.user_id]
                       const hostLabel = hostAssignment?.full_name
                         ? `${hostAssignment.full_name}${hostAssignment.position ? ` — ${hostAssignment.position}` : ''}`
                         : '—'
                       return (
                         <tr key={user.user_id} className="transition-colors hover:bg-[#F4F7F1]">
                           <td className="px-4 py-3 font-medium text-gray-900 sm:px-5">
                             {user.full_name || (
                               <span className="flex items-center gap-2">
                                 <Users className="h-4 w-4 text-gray-400" />
                                 <span>No name set</span>
                               </span>
                             )}
                           </td>
                           <td className="px-4 py-3 text-gray-600 sm:px-5">{user.email}</td>
                           <td className="px-4 py-3">
                             <span className="inline-flex items-center rounded-full bg-[#0B3D20]/10 px-2.5 py-1 text-xs font-semibold text-[#0B3D20]">
                                {user.role === 'PA_TO_CI' ? 'PA to CI' : user.role === 'PA_TO_DIRECTOR' ? 'PA to Director' : user.role === 'PA_TO_COMMANDER' ? 'PA to Commander' : user.role}
                             </span>
                           </td>
                           <td className="px-4 py-3 text-gray-600 sm:px-5">{hostLabel}</td>
                           <td className="px-4 py-3 text-gray-600 sm:px-5">
                             {user.created_at ? new Date(user.created_at).toLocaleDateString() : '—'}
                           </td>
                           <td className="px-4 py-3">
                             <div className="flex items-center justify-end gap-2">
                               <button
                                 onClick={() => handleEdit(user)}
                                 className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-[#0B3D20]/10 hover:text-[#0B3D20] focus:outline-none focus:ring-2 focus:ring-[#0B3D20]/30"
                                 aria-label="Edit user"
                               >
                                 <Edit className="h-4 w-4" />
                               </button>
                                <button
                                  onClick={() => handleDelete(user.user_id)}
                                  className="flex h-9 w-9 items-center justify-center rounded-lg text-red-600 transition-colors hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-300"
                                  aria-label="Delete user"
                                >
                                  <Trash2 className="h-4 w-4 text-red-600" />
                                </button>
                                {userRole === 'Admin' && user.user_id !== currentUserId && (
                                  <button
                                    onClick={() => { setResetPasswordUser(user); setResetNewPassword(''); setResetConfirmed(false) }}
                                    className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-gray-600 transition-colors hover:bg-[#0B3D20]/10 hover:text-[#0B3D20]"
                                    aria-label="Reset password"
                                    title="Reset Password"
                                  >
                                    <Key className="h-4 w-4" />
                                    <span className="hidden sm:inline">Reset</span>
                                  </button>
                                )}
                             </div>
                           </td>
                         </tr>
                        )
                      })}
                    </tbody>
               </table>
            )}
          </div>
          {!loading && filteredUsers.length === 0 && (
            <div className="py-12 text-center">
              <p className="text-gray-500">{searchTerm || roleFilter !== 'all' ? 'No users match these filters' : 'No users found'}</p>
            </div>
          )}
        </section>

        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-200 p-4">
                <h2 className="text-lg font-semibold text-gray-900">
                  {editingUser ? 'Edit User' : 'Add User'}
                </h2>
                <button
                  onClick={() => { setModalOpen(false); setCredentials(null) }}
                  className="flex h-10 w-10 items-center justify-center rounded-md text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#176B35]/30"
                  aria-label="Close modal"
                >
                  <X className="h-5 w-5" />
                </button>
                  </div>
              <form onSubmit={handleSubmit}>
                <div className="p-4 space-y-5">
                  {credentials ? (
                    <div className="rounded-lg bg-green-50 p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <div className="h-5 w-5 rounded-full bg-green-100 flex items-center justify-center">
                          <svg className="h-3 w-3 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                        </div>
                        <p className="text-sm font-medium text-green-800">User Account Created</p>
                      </div>
                      <div className="ml-7 text-xs text-green-700 space-y-1">
                        <p>Name: {credentials.name}</p>
                        <p>Email: {credentials.email}</p>
                        <p>Role: {credentials.role === 'PA_TO_CI' ? 'PA to CI' : credentials.role === 'PA_TO_DIRECTOR' ? 'PA to Director' : credentials.role === 'PA_TO_COMMANDER' ? 'PA to Commander' : credentials.role}</p>
                        {credentials.assignedHost && <p>Assigned Host: {credentials.assignedHost}</p>}
                        <div className="mt-2 pt-2 border-t border-green-200">
                          <p className="font-medium text-green-800">Temporary Password:</p>
                          <p className="font-mono font-bold text-green-900 mt-1">{credentials.tempPassword}</p>
                        </div>
                        <p className="mt-2 text-green-600">Give these temporary credentials to the user. They must change the password on first login.</p>
                      </div>
                      <div className="ml-7 flex gap-2 mt-3">
                        <button
                          type="button"
                          onClick={() => { navigator.clipboard.writeText(credentials.tempPassword); showNotification('success', 'Password copied to clipboard') }}
                          className="rounded-lg bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700"
                        >
                          Copy Temporary Password
                        </button>
                        <button
                          type="button"
                          onClick={() => { setModalOpen(false); setCredentials(null) }}
                          className="rounded-lg border border-green-300 px-3 py-1.5 text-xs font-medium text-green-700 hover:bg-green-100"
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-600">Account Information</h3>
                        <div className="space-y-3">
                          <div>
                            <label className="mb-1 block text-sm font-medium text-gray-700">Email <span className="text-red-500">*</span></label>
                            <input
                              type="email"
                              value={formData.email}
                              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                              required
                              placeholder="Enter email"
                              disabled={!!editingUser}
                              className={validationErrors.email ? 'border-red-300 ' + inputClasses : inputClasses}
                            />
                            {validationErrors.email && <p className="mt-1 text-xs text-red-600">{validationErrors.email}</p>}
                          </div>
                          <div>
                            <label className="mb-1 block text-sm font-medium text-gray-700">Full Name <span className="text-red-500">*</span></label>
                            <input
                              type="text"
                              value={formData.full_name}
                              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                              required
                              placeholder="Enter full name"
                              className={validationErrors.full_name ? 'border-red-300 ' + inputClasses : inputClasses}
                            />
                            {validationErrors.full_name && <p className="mt-1 text-xs text-red-600">{validationErrors.full_name}</p>}
                          </div>
                        </div>
                      </div>

                      <div>
                        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-600">Role</h3>
                        <select
                          value={formData.role}
                          onChange={(e) => {
                            const newRole = e.target.value as UserRole
                            setFormData({ ...formData, role: newRole, assigned_host_id: '', assigned_director_id: '' })
                            if (newRole === 'PA_TO_CI' && ciEmployees.length === 0) {
                              fetchCiEmployees()
                            }
                            if (newRole === 'PA_TO_DIRECTOR' && directors.length === 0) {
                              fetchDirectors()
                            }
                            if (newRole === 'PA_TO_COMMANDER' && commanders.length === 0) {
                              fetchCommanders()
                            }
                          }}
                          className={validationErrors.role ? 'border-red-300 ' + selectClasses : selectClasses}
                        >
                          <option value="Admin">Admin</option>
                          <option value="Receptionist">Receptionist</option>
                          <option value="Security">Security</option>
                          <option value="Host Employee">Host Employee</option>
                          <option value="PA_TO_DIRECTOR">PA to Director</option>
                          <option value="PA_TO_COMMANDER">PA to Commander</option>
                          <option value="PA_TO_CI">PA to CI</option>
                        </select>
                        {validationErrors.role && <p className="mt-1 text-xs text-red-600">{validationErrors.role}</p>}
                      </div>

                      {(formData.role === 'PA_TO_CI' || formData.role === 'PA_TO_DIRECTOR' || formData.role === 'PA_TO_COMMANDER') && (
                        <div>
                          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-600">Host Assignment</h3>
                          {formData.role === 'PA_TO_CI' && (
                            <div>
                              <label className="mb-1 block text-sm font-medium text-gray-700">Assigned CI <span className="text-red-500">*</span></label>
                              <SearchableCombobox
                                options={ciEmployeeOptions}
                                value={formData.assigned_host_id}
                                onChange={(val) => setFormData({ ...formData, assigned_host_id: val })}
                                placeholder="Search and select a CI..."
                                searchPlaceholder="Search CIs..."
                                noResultsText="No CI found"
                                loading={ciEmployeesLoading}
                                required
                                className="w-full"
                              />
                              {validationErrors.assigned_host_id && <p className="mt-1 text-xs text-red-600">{validationErrors.assigned_host_id}</p>}
                            </div>
                          )}
                          {(formData.role === 'PA_TO_DIRECTOR' || formData.role === 'PA_TO_COMMANDER') && (
                            <div>
                              {formData.role === 'PA_TO_DIRECTOR' && (
                                <div>
                                  <label className="mb-1 block text-sm font-medium text-gray-700">Assigned Director <span className="text-red-500">*</span></label>
                                  <SearchableCombobox
                                    options={directorOptions}
                                    value={formData.assigned_director_id}
                                    onChange={(val) => setFormData({ ...formData, assigned_director_id: val })}
                                    placeholder="Search and select a Director..."
                                    searchPlaceholder="Search Directors..."
                                    noResultsText="No Director found"
                                    loading={directorsLoading}
                                    required
                                    className="w-full"
                                  />
                                  {validationErrors.assigned_director_id && <p className="mt-1 text-xs text-red-600">{validationErrors.assigned_director_id}</p>}
                                </div>
                              )}
                              {formData.role === 'PA_TO_COMMANDER' && (
                                <div>
                                  <label className="mb-1 block text-sm font-medium text-gray-700">Assigned Commander <span className="text-red-500">*</span></label>
                                  <SearchableCombobox
                                    options={commanderOptions}
                                    value={formData.assigned_director_id}
                                    onChange={(val) => setFormData({ ...formData, assigned_director_id: val })}
                                    placeholder="Search and select a Commander..."
                                    searchPlaceholder="Search Commanders..."
                                    noResultsText="No Commander found"
                                    loading={commandersLoading}
                                    required
                                    className="w-full"
                                  />
                                  {validationErrors.assigned_director_id && <p className="mt-1 text-xs text-red-600">{validationErrors.assigned_director_id}</p>}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {!editingUser && (
                        <div>
                          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-600">Account Password</h3>
                          <div className="space-y-3">
                            <div className="flex items-center gap-2">
                              <input
                                id="mustChangePassword"
                                type="checkbox"
                                checked={mustChangePassword}
                                onChange={(e) => setMustChangePassword(e.target.checked)}
                                className="h-4 w-4 rounded border-gray-300 text-[#0B3D20] focus:ring-[#176B35]"
                              />
                              <label htmlFor="mustChangePassword" className="text-sm text-gray-700">
                                Require user to change password on first login
                              </label>
                            </div>
                            <p className="text-xs text-gray-500">A secure temporary password will be generated automatically.</p>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
                {!credentials && (
                  <div className="flex justify-end gap-3 border-t border-gray-200 p-4">
                    <button
                      type="button"
                      onClick={() => { setModalOpen(false); setCredentials(null) }}
                      className="min-h-11 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#176B35]/30"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#0B3D20] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#124526] focus:outline-none focus:ring-2 focus:ring-[#176B35]/40 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {submitting && <NaacLoader className="h-4 w-4" />}
                      {editingUser ? 'Update User' : 'Create User'}
                    </button>
                  </div>
                )}
              </form>
            </div>
          </div>
        )}
      </div>

      {resetPasswordUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-[420px] rounded-xl border border-gray-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 p-4">
              <h2 className="text-lg font-semibold text-gray-900">Reset Password</h2>
              <button onClick={() => { setResetPasswordUser(null); setResetNewPassword(''); setResetConfirmed(false) }} className="p-1 rounded-md hover:bg-gray-100" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleResetPassword} className="p-4 space-y-4">
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                <p className="text-sm font-medium text-gray-900">{resetPasswordUser.full_name || 'Unnamed user'}</p>
                <p className="text-xs text-gray-600">{resetPasswordUser.email}</p>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">New Password (optional)</label>
                <input
                  type="password"
                  value={resetNewPassword}
                  onChange={(e) => setResetNewPassword(e.target.value)}
                  placeholder="Leave blank to auto-generate a secure password"
                  className={inputClasses}
                />
                <p className="mt-1 text-xs text-gray-500">8+ characters with upper, lower and number. The user must change it after logging in.</p>
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={resetConfirmed} onChange={(e) => setResetConfirmed(e.target.checked)} className="h-4 w-4 rounded border-gray-300 text-[#0B3D20] focus:ring-[#176B35]" />
                I confirm I want to reset this user&apos;s password.
              </label>
              <div className="flex justify-end gap-2 border-t border-gray-200 pt-4">
                <button type="button" onClick={() => { setResetPasswordUser(null); setResetNewPassword(''); setResetConfirmed(false) }} className="min-h-11 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50">Cancel</button>
                <button type="submit" disabled={resetSubmitting || !resetConfirmed} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#0B3D20] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#124526] disabled:cursor-not-allowed disabled:opacity-50">
                  {resetSubmitting ? <NaacLoader className="h-4 w-4" /> : <Key className="h-4 w-4" />}
                  Reset Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {resetResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-[420px] rounded-xl border border-gray-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 p-4">
              <h2 className="text-lg font-semibold text-gray-900">Temporary Password</h2>
              <button onClick={() => setResetResult(null)} className="p-1 rounded-md hover:bg-gray-100" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-sm text-gray-600">Reset for <span className="font-medium text-gray-900">{resetResult.email}</span>. Copy now — shown only once.</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 break-all rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-[#0B3D20]">{resetResult.tempPassword}</code>
                <button type="button" onClick={() => navigator.clipboard?.writeText(resetResult.tempPassword)} className="min-h-11 rounded-lg bg-[#0B3D20] px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#124526]">Copy</button>
              </div>
              <p className="text-xs text-amber-400">The user must change this password immediately after logging in.</p>
              <div className="flex justify-end">
                <button type="button" onClick={() => setResetResult(null)} className="min-h-11 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50">Done</button>
              </div>
            </div>
          </div>
        </div>
      )}
        </main>
      </div>
    </div>
  )
}



