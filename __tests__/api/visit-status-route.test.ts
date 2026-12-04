import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => {
  const roleQuery = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn(),
  }
  const visitQuery = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn(),
  }

  return {
    applyVisitStatusChange: vi.fn(),
    createVisitStatusNotification: vi.fn(),
    getCurrentUser: vi.fn(),
    getHostEmployeeIdForPA: vi.fn(),
    from: vi.fn((table: string) => table === 'user_roles' ? roleQuery : visitQuery),
    roleQuery,
    visitQuery,
  }
})

vi.mock('@/lib/auth', () => ({
  getCurrentUser: mocks.getCurrentUser,
}))

vi.mock('@/lib/demo', () => ({
  isDemoMode: () => false,
}))

vi.mock('@/lib/supabase-admin', () => ({
  supabaseAdmin: { from: mocks.from },
}))

vi.mock('@/lib/server/pa-helpers', () => ({
  getHostEmployeeIdForPA: mocks.getHostEmployeeIdForPA,
}))

vi.mock('@/lib/server/notifications', () => ({
  createVisitStatusNotification: mocks.createVisitStatusNotification,
}))

vi.mock('@/lib/server/visit-status', () => ({
  applyVisitStatusChange: mocks.applyVisitStatusChange,
  InvalidTransitionError: class InvalidTransitionError extends Error {},
}))

import { POST } from '@/app/api/visits/[id]/status/route'

describe('POST /api/visits/[id]/status', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getCurrentUser.mockResolvedValue({ id: 'admin-1' })
    mocks.roleQuery.single.mockResolvedValue({ data: { role: 'Admin' }, error: null })
    mocks.visitQuery.single.mockResolvedValue({
      data: {
        employee_id: 'employee-1',
        visitor: { full_name: 'Visitor One' },
        employee: { full_name: 'Host One', user_id: 'host-1' },
      },
      error: null,
    })
    mocks.applyVisitStatusChange.mockResolvedValue({
      outcome: 'success',
      visit_id: 'visit-1',
      status: 'checked_in',
      message: 'OK',
    })
    mocks.createVisitStatusNotification.mockResolvedValue(undefined)
  })

  it('does not send a PA role for Admin check-in', async () => {
    const request = new NextRequest(
      'http://localhost:3000/api/visits/visit-1/status?id=visit-1',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'checked_in' }),
      }
    )

    const response = await POST(request)

    expect(response.status).toBe(200)
    expect(mocks.applyVisitStatusChange).toHaveBeenCalledWith(
      'visit-1',
      'checked_in',
      expect.objectContaining({ approvedBy: 'admin-1', paRole: null })
    )
  })
})
