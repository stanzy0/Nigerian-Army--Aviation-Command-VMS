'use client'

import { NaacLoader } from '@/components/ui/naac-loader'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { logAuditAction } from '@/lib/client/audit'
import { Users, Building2, MapPin, BriefcaseBusiness, Plus, Edit, Trash2, X } from 'lucide-react'
import type { Employee, EmployeeFormData, Department, Position, OfficeLocation } from '@/lib/types/employee'
import { getCurrentUser, PERMISSIONS, type UserRole } from '@/lib/auth-client'
import { getEmployees, createEmployee, updateEmployee, deleteEmployee, getLookups, uploadEmployeePhoto } from '@/lib/client/employees'
import SearchableCombobox from '@/components/ui/SearchableCombobox'
import PremiumSidebar from '@/components/dashboard/premium/PremiumSidebar'
import PremiumHeader from '@/components/dashboard/premium/PremiumHeader'
import PremiumStatCard from '@/components/dashboard/premium/PremiumStatCard'

const initialFormData: EmployeeFormData & { department_id?: string | null; position_id?: string | null; office_location_id?: string | null } = {
  full_name: '',
  email: '',
  phone: '',
  department: '',
  position: '',
  office_location: '',
  date_of_birth: null,
  birthday_public: false,
  department_id: null,
  position_id: null,
  office_location_id: null,
}

const inputClasses = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 placeholder:text-gray-400 focus:border-[#176B35] focus:outline-none focus:ring-2 focus:ring-[#176B35]/20'

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [authChecking, setAuthChecking] = useState(true)
  const [userRole, setUserRole] = useState<UserRole>('Receptionist')
  const [userEmail, setUserEmail] = useState('')
  const [userName, setUserName] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null)
  const [formData, setFormData] = useState<EmployeeFormData & { department_id?: string | null; position_id?: string | null; office_location_id?: string | null }>(initialFormData)
  const [submitting, setSubmitting] = useState(false)
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [departments, setDepartments] = useState<Department[]>([])
  const [positions, setPositions] = useState<Position[]>([])
  const [officeLocations, setOfficeLocations] = useState<OfficeLocation[]>([])
  const [loadingLookups, setLoadingLookups] = useState(true)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [photoUploading, setPhotoUploading] = useState(false)
  const realtimeChannel = useRef<ReturnType<typeof supabase.channel> | null>(null)

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), 3000)
  }

  const fetchEmployees = async () => {
    setLoading(true)
    try {
      const data = await getEmployees()
      setEmployees(data)
    } catch (err) {
      showNotification('error', err instanceof Error ? err.message : 'Failed to fetch employees')
    }
    setLoading(false)
  }

  const fetchLookups = async () => {
    setLoadingLookups(true)
    try {
      const data = await getLookups()
      setDepartments(data.departments)
      setPositions(data.positions)
      setOfficeLocations(data.office_locations)
    } catch (err) {
      showNotification('error', err instanceof Error ? err.message : 'Failed to fetch lookup data')
    }
    setLoadingLookups(false)
  }

  const setupRealtime = () => {
    if (realtimeChannel.current) {
      supabase.removeChannel(realtimeChannel.current)
    }

    realtimeChannel.current = supabase
      .channel('employees-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'employees' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setEmployees(prev => [payload.new as Employee, ...prev])
          } else if (payload.eventType === 'UPDATE') {
            setEmployees(prev => prev.map(e => e.id === (payload.new as Employee).id ? payload.new as Employee : e))
          } else if (payload.eventType === 'DELETE') {
            setEmployees(prev => prev.filter(e => e.id !== (payload.old as Employee).id))
          }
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
      if (!PERMISSIONS[user.role]?.includes('employees')) {
        window.location.href = '/unauthorized'
        return
      }
      setUserRole(user.role)
      setUserEmail(user.email)
      setUserName(user.full_name || user.email.split('@')[0])
      setAuthChecking(false)
      fetchEmployees()
      fetchLookups()
      setupRealtime()
    }
    checkAuth()

    return () => {
      if (realtimeChannel.current) {
        supabase.removeChannel(realtimeChannel.current)
      }
      if (photoPreview) URL.revokeObjectURL(photoPreview)
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      let photoUrl = formData.photo_url || null

      if (editingEmployee) {
        if (photoFile) {
          setPhotoUploading(true)
          photoUrl = await uploadEmployeePhoto(editingEmployee.id, photoFile)
          setPhotoUploading(false)
        }
        await updateEmployee(editingEmployee.id, { ...formData, photo_url: photoUrl })
        logAuditAction('Employee Updated', 'employee', editingEmployee.id, `${formData.full_name} updated - ${formData.position} in ${formData.department}`)
      } else {
        const newEmployee = await createEmployee({ ...formData, photo_url: null })
        if (photoFile) {
          setPhotoUploading(true)
          photoUrl = await uploadEmployeePhoto(newEmployee.id, photoFile)
          setPhotoUploading(false)
          await updateEmployee(newEmployee.id, { photo_url: photoUrl })
        }
        logAuditAction('Employee Created', 'employee', newEmployee.id, `${formData.full_name} added - ${formData.position} in ${formData.department}`)
      }

      fetchEmployees()
      showNotification('success', editingEmployee ? 'Employee updated successfully' : 'Employee added successfully')

      // Reset/close only after a successful save so edits are never lost on error.
      setSubmitting(false)
      setModalOpen(false)
      setEditingEmployee(null)
      setFormData(initialFormData)
      setPhotoFile(null)
      setPhotoPreview(null)
      setPhotoUploading(false)
    } catch (err) {
      showNotification('error', err instanceof Error ? err.message : 'Failed to save employee')
      setSubmitting(false)
      setPhotoUploading(false)
    }
  }

  const handleEdit = (employee: Employee) => {
    setEditingEmployee(employee)
    setFormData({
      full_name: employee.full_name || '',
      email: employee.email || '',
      phone: employee.phone || '',
      department: employee.department || '',
      position: employee.position || '',
      office_location: employee.office_location || '',
      date_of_birth: employee.date_of_birth || null,
      birthday_public: employee.birthday_public === true,
      photo_url: employee.photo_url || null,
      // Resolve the selected ids from the loaded lookups so the comboboxes are
      // populated in edit mode (the Employee record only carries names).
      department_id: departments.find((d) => d.name === employee.department)?.id || null,
      position_id: positions.find((p) => p.title === employee.position)?.id || null,
      office_location_id:
        officeLocations.find(
          (l) => (l.display_name || l.name) === employee.office_location
        )?.id || null,
    })
    setPhotoFile(null)
    setPhotoPreview(employee.photo_url || null)
    setModalOpen(true)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this employee?')) return

    const employeeToDelete = employees.find((emp) => emp.id === id)

    try {
      await deleteEmployee(id)
      logAuditAction('Employee Deleted', 'employee', id, `${employeeToDelete?.full_name || id} deleted - was ${employeeToDelete?.position} in ${employeeToDelete?.department}`)
      showNotification('success', 'Employee deleted successfully')
      fetchEmployees()
    } catch (err) {
      showNotification('error', err instanceof Error ? err.message : 'Failed to delete employee')
    }
  }

  const filteredEmployees = employees.filter(
    (emp) =>
      emp.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.department.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const openAddModal = () => {
    setEditingEmployee(null)
    setFormData(initialFormData)
    setPhotoFile(null)
    setPhotoPreview(null)
    setModalOpen(true)
  }

  const handleDepartmentChange = (deptId: string) => {
    const dept = departments.find(d => d.id === deptId)
    setFormData((prev) => ({
      ...prev,
      department_id: deptId,
      department: dept?.name || '',
      office_location_id: null,
      office_location: '',
    }))
  }

  const handlePositionChange = (posId: string) => {
    const pos = positions.find(p => p.id === posId)
    setFormData((prev) => ({
      ...prev,
      position_id: posId,
      position: pos?.title || '',
    }))
  }

  const handleOfficeLocationChange = (locId: string) => {
    const loc = officeLocations.find(l => l.id === locId)
    setFormData((prev) => ({
      ...prev,
      office_location_id: locId,
      office_location: loc?.display_name || loc?.name || '',
    }))
  }

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null
    if (!file) {
      setPhotoFile(null)
      if (photoPreview) URL.revokeObjectURL(photoPreview)
      setPhotoPreview(null)
      return
    }
    if (photoPreview) URL.revokeObjectURL(photoPreview)
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  const filteredOfficeLocations = officeLocations

  if (authChecking) {
    return (
      <div className="flex h-screen items-center justify-center bg-dashboard-bg">
        <NaacLoader className="h-8 w-8 text-[#F59E0B]" />
      </div>
    )
  }

  const departmentCount = new Set(employees.map((employee) => employee.department).filter(Boolean)).size
  const positionCount = new Set(employees.map((employee) => employee.position).filter(Boolean)).size
  const officeCount = new Set(employees.map((employee) => employee.office_location).filter(Boolean)).size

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
        currentPath="/employees"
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
          title="Employee Directory"
          subtitle="Manage personnel records and assignments"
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
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F8D47A]">Personnel administration</p>
                <h2 className="mt-2 text-xl font-semibold text-white sm:text-2xl">Employee directory</h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-[#D3E3D0]">Maintain employee contact details, department assignments and office locations.</p>
              </div>
              <button
                onClick={openAddModal}
                className="relative inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-semibold text-[#10150D] transition-colors hover:bg-[#F8C65A] focus:outline-none focus:ring-2 focus:ring-white/70 sm:self-auto"
              >
                <Plus className="h-4 w-4" />
                Add Employee
              </button>
            </section>

            <section aria-label="Employee statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <PremiumStatCard title="Total Employees" value={employees.length} icon={Users} color="army" index={0} />
              <PremiumStatCard title="Departments" value={departmentCount} icon={Building2} color="gold" index={1} />
              <PremiumStatCard title="Positions" value={positionCount} icon={BriefcaseBusiness} color="olive" index={2} />
              <PremiumStatCard title="Office Locations" value={officeCount} icon={MapPin} color="gray" index={3} />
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
          <div className="border-b border-gray-100 p-4 sm:p-5">
            <h2 className="text-lg font-semibold text-gray-900">Employee records</h2>
            <p className="mt-1 text-sm text-gray-500">Showing {filteredEmployees.length} of {employees.length} employees</p>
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
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Full Name</th>
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Email</th>
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Phone</th>
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Department</th>
                    <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Position</th>
                    <th className="w-24 px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 sm:px-5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredEmployees.map((employee) => (
                    <tr key={employee.id} className="transition-colors hover:bg-[#F4F7F1]">
                      <td className="px-4 py-3 font-medium text-gray-900 sm:px-5">{employee.full_name}</td>
                      <td className="px-4 py-3 text-gray-600 sm:px-5">{employee.email}</td>
                      <td className="px-4 py-3 text-gray-600 sm:px-5">{employee.phone || '—'}</td>
                      <td className="px-4 py-3 text-gray-600 sm:px-5">{employee.department || '—'}</td>
                      <td className="px-4 py-3 text-gray-600 sm:px-5">{employee.position || '—'}</td>
                      <td className="px-4 py-3 sm:px-5">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleEdit(employee)}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-[#0B3D20]/10 hover:text-[#0B3D20] focus:outline-none focus:ring-2 focus:ring-[#0B3D20]/30"
                            aria-label="Edit employee"
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(employee.id)}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-red-600 transition-colors hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-300"
                            aria-label="Delete employee"
                          >
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {!loading && filteredEmployees.length === 0 && (
            <div className="py-12 text-center">
              <p className="text-gray-500">
                {searchTerm ? 'No employees match your search' : 'No employees found'}
              </p>
            </div>
          )}
        </section>

        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
            <div className="w-full max-w-md rounded-t-2xl border border-gray-200 bg-white shadow-2xl max-h-[90vh] sm:max-h-[85vh] flex flex-col">
              <div className="flex-shrink-0 flex items-center justify-between border-b border-gray-200 p-4">
                <h2 className="text-lg font-semibold text-gray-900">
                  {editingEmployee ? 'Edit Employee' : 'Add Employee'}
                </h2>
                <button
                  onClick={() => setModalOpen(false)}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#176B35]/30"
                  aria-label="Close modal"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
                <div className="p-4 space-y-4">
                  <div>
                    <label htmlFor="full_name" className="mb-1 block text-sm font-medium text-gray-700">
                      Full Name
                    </label>
                    <input
                      id="full_name"
                      type="text"
                      value={formData.full_name}
                      onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                      required
                      placeholder="Enter full name"
                      className={inputClasses}
                    />
                  </div>
                  <div>
                    <label htmlFor="email" className="mb-1 block text-sm font-medium text-gray-700">
                      Email
                    </label>
                    <input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      required
                      placeholder="Enter email"
                      className={inputClasses}
                    />
                  </div>
                  <div>
                    <label htmlFor="phone" className="mb-1 block text-sm font-medium text-gray-700">
                      Phone
                    </label>
                    <input
                      id="phone"
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="Enter phone number"
                      className={inputClasses}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">Department *</label>
                    <SearchableCombobox
                      options={departments.map((d) => ({ value: d.id, label: d.name }))}
                      value={formData.department_id || ''}
                      onChange={handleDepartmentChange}
                      placeholder="Select department..."
                      searchPlaceholder="Search departments..."
                      noResultsText="No departments found"
                      loading={loadingLookups}
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">Office Location *</label>
                    <SearchableCombobox
                      options={filteredOfficeLocations.map((l) => ({ value: l.id, label: l.display_name || l.name }))}
                      value={formData.office_location_id || ''}
                      onChange={handleOfficeLocationChange}
                      placeholder="Select office location..."
                      searchPlaceholder="Search office locations..."
                      noResultsText="No office locations found"
                      disabled={false}
                      loading={loadingLookups}
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">Position *</label>
                    <SearchableCombobox
                      options={positions.map((p) => ({ value: p.id, label: p.title }))}
                      value={formData.position_id || ''}
                      onChange={handlePositionChange}
                      placeholder="Select position..."
                      searchPlaceholder="Search positions..."
                      noResultsText="No positions found"
                      loading={loadingLookups}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="date_of_birth" className="mb-1 block text-sm font-medium text-gray-700">
                      Date of Birth
                    </label>
                    <input
                      id="date_of_birth"
                      type="date"
                      value={formData.date_of_birth || ''}
                      onChange={(e) => setFormData({ ...formData, date_of_birth: e.target.value || null })}
                      placeholder="Select date of birth"
                      className={inputClasses}
                    />
                    <p className="mt-1 text-xs text-gray-500">Optional. Used for birthday celebration display.</p>
                  </div>
                  <div>
                    <label htmlFor="photo_upload" className="mb-1 block text-sm font-medium text-gray-700">
                      Employee Photograph
                    </label>
                    <input
                      id="photo_upload"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoChange}
                      className="mt-1 block w-full text-sm text-gray-600 file:mr-4 file:rounded-lg file:border-0 file:bg-[#0B3D20]/10 file:px-4 file:py-2 file:font-semibold file:text-[#0B3D20] hover:file:bg-[#0B3D20]/15"
                    />
                    {photoUploading && (
                      <p className="mt-1 text-xs text-[#0B3D20]">Uploading photograph...</p>
                    )}
                    {!photoUploading && photoPreview && (
                      <div className="mt-3 flex items-center gap-3">
                        <img
                          src={photoPreview}
                          alt="Photo preview"
                          className="w-20 h-20 rounded-full object-cover border-2 border-[#C8A646]/30"
                        />
                        <span className="text-xs text-gray-600">Photo selected</span>
                      </div>
                    )}
                    {!photoUploading && !photoPreview && formData.photo_url && (
                      <div className="mt-3 flex items-center gap-3">
                        <img
                          src={formData.photo_url}
                          alt="Current photograph"
                          className="w-20 h-20 rounded-full object-cover border-2 border-[#C8A646]/30"
                        />
                        <span className="text-xs text-gray-600">Current photograph</span>
                      </div>
                    )}
                    <p className="mt-1 text-xs text-gray-500">Accepted formats: JPG, JPEG, PNG, WebP. Maximum size: 5 MB.</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <input
                      id="birthday_public"
                      type="checkbox"
                      checked={formData.birthday_public === true}
                      onChange={(e) => setFormData({ ...formData, birthday_public: e.target.checked })}
                      className="h-4 w-4 rounded border-gray-300 text-[#0B3D20] focus:ring-[#176B35]"
                    />
                    <div>
                      <label htmlFor="birthday_public" className="text-sm font-medium leading-6 text-gray-700">
                        Allow birthday to be shown on public display
                      </label>
                      <p className="mt-1 text-xs text-gray-500">Only name and department will be displayed — never date of birth or age.</p>
                    </div>
                  </div>
                </div>
                <div className="flex-shrink-0 flex justify-end gap-3 border-t border-gray-200 p-4">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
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
                    {editingEmployee ? 'Update' : 'Add'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
      </main>
      </div>
    </div>
  )
}



