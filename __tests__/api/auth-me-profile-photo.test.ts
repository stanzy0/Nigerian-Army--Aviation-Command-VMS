import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  from: vi.fn(),
}))

vi.mock('@/lib/demo', () => ({
  isDemoMode: () => false,
}))

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: { getUser: mocks.getUser },
  })),
}))

vi.mock('@/lib/supabase-admin', () => ({
  supabaseAdmin: { from: mocks.from },
}))

import { GET } from '@/app/api/auth/me/route'

describe('/api/auth/me profile photo', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getUser.mockResolvedValue({
      data: { user: { id: 'employee-1', email: 'stanley@example.test' } },
      error: null,
    })
    mocks.from.mockImplementation((table: string) => {
      const query = {
        select: vi.fn(),
        eq: vi.fn(),
        maybeSingle: vi.fn().mockResolvedValue(
          table === 'user_roles'
            ? {
                data: {
                  role: 'Admin',
                  full_name: 'Stanley',
                  created_at: '2026-01-01T00:00:00.000Z',
                  must_change_password: false,
                },
                error: null,
              }
            : { data: { photo_url: 'https://example.test/employee-photo.jpg' }, error: null }
        ),
      }
      query.select.mockReturnValue(query)
      query.eq.mockReturnValue(query)
      return query
    })
  })

  it('returns the authenticated employee registration photo', async () => {
    const request = new NextRequest('http://localhost/api/auth/me')

    const response = await GET(request)
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.data.photo_url).toBe('https://example.test/employee-photo.jpg')
    expect(mocks.from).toHaveBeenCalledWith('employees')
  })
})
