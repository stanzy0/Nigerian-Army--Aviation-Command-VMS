import { describe, expect, it } from 'vitest'
import { shouldRedirectToLoginAfterLogout } from '@/lib/auth/session-redirect'

describe('session timeout logout redirect', () => {
  it('keeps the public homepage open after logout', () => {
    expect(shouldRedirectToLoginAfterLogout('/')).toBe(false)
  })

  it('does not redirect again when already on the login page', () => {
    expect(shouldRedirectToLoginAfterLogout('/login')).toBe(false)
  })

  it('redirects protected pages to login', () => {
    expect(shouldRedirectToLoginAfterLogout('/dashboard')).toBe(true)
  })
})
