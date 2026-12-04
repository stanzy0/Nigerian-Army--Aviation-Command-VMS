import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  from: vi.fn(),
  maybeSingle: vi.fn(),
}))

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: { getUser: mocks.getUser },
  })),
}))

vi.mock('@/lib/supabase-admin', () => ({
  supabaseAdmin: { from: mocks.from },
}))

vi.mock('@/lib/demo', () => ({
  isDemoMode: () => false,
}))

import { getCurrentUserFromRequest } from '@/lib/auth'

describe('getCurrentUserFromRequest', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getUser.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'user@example.test' } },
      error: null,
    })
    mocks.maybeSingle.mockResolvedValue({
      data: {
        role: 'Admin',
        full_name: 'Test Admin',
        created_at: '2026-01-01T00:00:00.000Z',
        must_change_password: false,
      },
      error: null,
    })
    const query = {
      select: vi.fn(),
      eq: vi.fn(),
      maybeSingle: mocks.maybeSingle,
    }
    query.select.mockReturnValue(query)
    query.eq.mockReturnValue(query)
    mocks.from.mockReturnValue(query)
  })

  it('validates a Bearer token through Supabase and resolves the user role', async () => {
    const request = new Request('http://localhost/api/notifications', {
      headers: { authorization: 'Bearer access-token' },
    })

    const user = await getCurrentUserFromRequest(request)

    expect(mocks.getUser).toHaveBeenCalledWith('access-token')
    expect(user).toMatchObject({ id: 'user-1', role: 'Admin' })
  })

  it('keeps using cookie-based auth when no Bearer token is supplied', async () => {
    const request = new Request('http://localhost/api/notifications')

    await getCurrentUserFromRequest(request)

    expect(mocks.getUser).toHaveBeenCalledWith()
  })
})
