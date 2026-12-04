export type UserRole = 'Admin' | 'Commandant' | 'Director' | 'Receptionist' | 'Security' | 'Host Employee' | 'PA_TO_DIRECTOR' | 'PA_TO_CI' | 'PA_TO_COMMANDER'

export interface UserWithRole {
  id: string
  email: string
  full_name: string | null
  role: UserRole | null
  created_at: string | null
  photo_url?: string | null
  must_change_password?: boolean
  missingRole?: boolean
}

export const PERMISSIONS: Record<UserRole, string[]> = {
  Admin: [
    'dashboard',
    'visitors',
    'visits',
    'employees',
    'reports',
    'audit-logs',
    'scanner',
    'settings',
    'users',
    'delete-records',
    'export-reports',
    'emergency',
    'vehicles',
    'watchlist',
    'documents',
    'analytics',
    'host',
    'email',
    'badges',
    'invitations',
    'operations',
  ],
  Commandant: [
    'dashboard',
    'analytics',
    'reports',
    'audit-logs',
    'visitors',
    'visits',
    'documents',
    'security',
    'host',
    'settings',
    'operations',
  ],
  Director: [
    'dashboard',
    'analytics',
    'reports',
    'audit-logs',
    'visitors',
    'visits',
    'documents',
    'security',
    'host',
    'settings',
    'operations',
  ],
  Receptionist: [
    'dashboard',
    'visitors',
    'visits',
    'scanner',
    'documents',
    'badges',
    'host',
    'invitations',
    'audit-logs',
  ],
  Security: [
    'dashboard',
    'scanner',
    'emergency',
    'vehicles',
    'watchlist',
    'documents',
    'analytics',
    'host',
    'invitations',
    'operations',
  ],
  'Host Employee': [
    'dashboard',
    'view-visitors',
    'view-visits',
    'host',
    'view-today-visits',
    'view-visit-history',
    'invitations',
  ],
  PA_TO_DIRECTOR: [
    'dashboard',
    'visits',
    'check-in',
    'check-out',
    'documents',
    'host',
  ],
  PA_TO_CI: [
    'dashboard',
    'visitors',
    'visits',
    'check-in',
    'check-out',
    'documents',
    'host',
  ],
  PA_TO_COMMANDER: [
    'dashboard',
    'visits',
    'check-in',
    'check-out',
    'documents',
    'host',
  ],
}
