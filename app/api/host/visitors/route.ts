import { NextRequest, NextResponse } from 'next/server'
import { requireRole } from '@/lib/auth-helpers'
import { isDemoMode } from '@/lib/demo'
import { getHostVisitors, approveVisitor, rejectVisitor, HostVisitActionError } from '@/lib/server/host'
import { supabaseAdmin } from '@/lib/supabase-admin'

async function getEmployeeIdForRequest(userId: string, requestedEmployeeId: string | null) {
  if (!supabaseAdmin) {
    return { employeeId: null, error: 'Server configuration error', status: 500 }
  }

  const { data: userRole, error: roleError } = await supabaseAdmin
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)
    .maybeSingle()

  if (roleError || !userRole) {
    return { employeeId: null, error: 'Unable to verify account role', status: 403 }
  }

  if (userRole.role === 'Host Employee') {
    const { data: employee, error: employeeError } = await supabaseAdmin
      .from('employees')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle()

    if (employeeError || !employee) {
      return { employeeId: null, error: 'No employee profile is linked to this account', status: 403 }
    }

    return { employeeId: employee.id, error: null, status: 200 }
  }

  if (!requestedEmployeeId) {
    return { employeeId: null, error: 'Employee ID required', status: 400 }
  }

  return { employeeId: requestedEmployeeId, error: null, status: 200 }
}

export async function GET(request: NextRequest) {
  const authResult = await requireRole(['Host Employee', 'Admin'])
  if (!authResult.authorized) {
    return NextResponse.json({ success: false, message: authResult.error, error: authResult.error }, { status: authResult.status })
  }
  if (!authResult.userId) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 })
  }

  try {
    const scope = await getEmployeeIdForRequest(
      authResult.userId,
      request.headers.get('x-employee-id'),
    )
    if (!scope.employeeId) {
      return NextResponse.json({ success: false, message: scope.error }, { status: scope.status })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') || undefined
    const search = searchParams.get('search') || undefined

    const visitors = await getHostVisitors(scope.employeeId, { status, search })
    return NextResponse.json({ success: true, data: visitors })
  } catch (err) {
    console.error('Host visitors error:', err)
    return NextResponse.json({ success: false, message: 'Something went wrong. Please try again.', error: '' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const authResult = await requireRole(['Host Employee', 'Admin'])
  if (!authResult.authorized) {
    return NextResponse.json({ success: false, message: authResult.error, error: authResult.error }, { status: authResult.status })
  }
  if (!authResult.userId) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 })
  }

  try {
    const body = await request.json()
    const { visitId, action, reason } = body

    if (typeof visitId !== 'string' || !visitId || !['approve', 'reject'].includes(action)) {
      return NextResponse.json({ success: false, message: 'A valid visit and action are required.' }, { status: 400 })
    }

    if (isDemoMode()) {
      return NextResponse.json({ success: true, data: { id: visitId, status: action === 'approve' ? 'approved' : 'rejected' } })
    }

    const scope = await getEmployeeIdForRequest(
      authResult.userId,
      request.headers.get('x-employee-id'),
    )
    if (!scope.employeeId) {
      return NextResponse.json({ success: false, message: scope.error }, { status: scope.status })
    }

    if (action === 'approve') {
      const updated = await approveVisitor(visitId, scope.employeeId)
      return NextResponse.json({ success: true, data: updated })
    }

    if (action === 'reject') {
      if (typeof reason !== 'string' || !reason.trim()) {
        return NextResponse.json({ success: false, message: 'A reason is required to decline this visit.' }, { status: 400 })
      }
      const updated = await rejectVisitor(visitId, scope.employeeId, reason.trim())
      return NextResponse.json({ success: true, data: updated })
    }

    return NextResponse.json({ success: false, message: '', error: '' }, { status: 400 })
  } catch (err) {
    if (err instanceof HostVisitActionError) {
      return NextResponse.json(
        { success: false, message: err.message, error: err.code },
        { status: err.statusCode }
      )
    }

    console.error('Host visitor action error:', err)
    return NextResponse.json({ success: false, message: 'Something went wrong. Please try again.', error: 'Internal server error' }, { status: 500 })
  }
}
