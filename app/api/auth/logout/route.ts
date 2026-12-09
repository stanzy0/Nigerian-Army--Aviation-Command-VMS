import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { getClientInfo, logAuthEvent, getUserDisplayName } from '@/lib/server/auth-audit'

function clearSessionCookies(response: NextResponse, request: NextRequest, supabaseUrl: string) {
  const projectRef = supabaseUrl
    .replace(/^https:\/\//, '')
    .replace(/\.supabase\.co$/, '')
  const cookieName = `sb-${projectRef}-auth-token`

  const all = request.cookies.getAll()
  const cookieNames = all.map((c) => c.name)
  const removeCookies = cookieNames.filter(
    (name) => name === cookieName || name.startsWith(`${cookieName}.`)
  )

  for (const name of removeCookies) {
    response.cookies.set(name, '', { path: '/', maxAge: 0 })
  }
}

export async function POST(request: NextRequest) {
  try {
    console.info('[api/auth/logout] logout attempt started')

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

    if (!supabaseUrl || !supabaseAnonKey) {
      console.error('[api/auth/logout] Supabase URL or API key not configured')
      return NextResponse.json({ error: 'Authentication service is not configured.' }, { status: 500 })
    }

    // Resolve the user and application role from the request's server session
    // before signing out; a standalone Supabase client has no request cookies.
    const user = await getCurrentUser()
    const clientInfo = getClientInfo(request)

    if (user) {
      const userDisplayName = getUserDisplayName({
        email: user.email,
        full_name: user.full_name,
      })

      await logAuthEvent({
        action: 'logout',
        entity_type: 'auth',
        entity_id: user.id,
        performed_by: userDisplayName,
        details: `User logged out (${user.email})`,
        role: user.role,
        ip_address: clientInfo.ip_address,
        user_agent: clientInfo.user_agent,
      })
    }

    // Destroy the authenticated session using the request-aware SSR client.
    const supabase = await createServerClient()
    const { error: signOutError } = await supabase.auth.signOut()
    if (signOutError) {
      console.error('[api/auth/logout] Failed to revoke session:', signOutError.message)
    }

    // Create response with redirect and clear the session cookie chunks.
    const response = NextResponse.redirect(new URL('/login', new URL(request.url).origin))
    clearSessionCookies(response, request, supabaseUrl)

    return response
  } catch (err) {
    console.error('[api/auth/logout] Unexpected error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  // Redirect-only logout for any GET-based navigation. This path is
  // intentionally non-logging to avoid duplicate logout events when the
  // primary POST flow (or the client SIGNED_OUT listener) also records one.
  const response = NextResponse.redirect(new URL('/login', new URL(request.url).origin))
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    clearSessionCookies(response, request, process.env.NEXT_PUBLIC_SUPABASE_URL)
  }
  return response
}