import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const BASE_URL = 'http://localhost:3000';
const { mockGetCurrentUser, mockLogAuthEvent, mockSignOut } = vi.hoisted(() => ({
  mockGetCurrentUser: vi.fn(),
  mockLogAuthEvent: vi.fn().mockResolvedValue(undefined),
  mockSignOut: vi.fn().mockResolvedValue({ error: null }),
}))

vi.mock('@/lib/auth', () => ({
  getCurrentUser: mockGetCurrentUser,
}))

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { signOut: mockSignOut },
  }),
}));

vi.mock('@/lib/server/auth-audit', () => ({
  getClientInfo: () => ({ ip_address: '1.1.1.1', user_agent: 'test-agent' }),
  logAuthEvent: mockLogAuthEvent,
  getUserDisplayName: (u: { email?: string | null; full_name?: string | null }) => u.full_name || u.email || 'unknown',
}));

import { POST as logout } from '@/app/api/auth/logout/route';

describe('POST /api/auth/logout clears auth cookie chunks', () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://abc.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
    mockGetCurrentUser.mockResolvedValue({
      id: 'u1',
      email: 'user@army.mil.ng',
      full_name: 'Jane User',
      role: 'Admin',
    })
    mockLogAuthEvent.mockClear()
    mockSignOut.mockClear()
  });

  it('records the authenticated user details and clears session cookie chunks', async () => {
    const cookieHeader =
      'sb-abc-auth-token.0=chunk0; sb-abc-auth-token.1=chunk1; sb-abc-auth-token=legacy; other_cookie=keep';
    const req = new NextRequest(new URL('/api/auth/logout', BASE_URL), {
      method: 'POST',
      headers: { Cookie: cookieHeader },
    });

    const res = await logout(req);
    expect(res.status).toBe(307); // NextResponse.redirect default
    expect(mockLogAuthEvent).toHaveBeenCalledWith(expect.objectContaining({
      action: 'logout',
      entity_id: 'u1',
      performed_by: 'Jane User',
      details: 'User logged out (user@army.mil.ng)',
      role: 'Admin',
    }))
    expect(mockSignOut).toHaveBeenCalledOnce()

    const setCookies = res.headers.getSetCookie();
    const cleared = setCookies.filter((c) => c.startsWith('sb-abc-auth-token'));
    // base chunk + two numbered chunks all cleared
    expect(cleared.length).toBe(3);
    for (const c of cleared) {
      expect(c).toMatch(/Max-Age=0/i);
    }
    // unrelated cookie is not touched
    expect(setCookies.some((c) => c.startsWith('other_cookie'))).toBe(false);
  });

  it('does not create an unknown logout audit record when no user is authenticated', async () => {
    mockGetCurrentUser.mockResolvedValue(null)
    const req = new NextRequest(new URL('/api/auth/logout', BASE_URL), { method: 'POST' })

    const res = await logout(req)

    expect(res.status).toBe(307)
    expect(mockLogAuthEvent).not.toHaveBeenCalled()
    expect(mockSignOut).toHaveBeenCalledOnce()
  })
});