import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { requireRole } from '@/lib/auth-helpers'
import { resolveSignedUrl } from '@/lib/server/visitor-documents'
import { logAuditAction } from '@/lib/server/audit'
import { isDemoMode } from '@/lib/demo'

// Authorised roles that may view visitor identity documents. PA and Host
// Employee roles are intentionally excluded (least privilege).
const VIEW_ROLES = ['Admin', 'Receptionist', 'Security']

// Returns a short-lived signed URL for a stored visitor document. The bucket is
// private, so possessing an object path is never sufficient — the requester
// must be an authorised, authenticated user.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (isDemoMode()) {
    return NextResponse.json({ success: true, url: 'https://example.com/demo.pdf' })
  }

  const auth = await requireRole(VIEW_ROLES)
  if (!auth.authorized) {
    return NextResponse.json(
      { success: false, message: auth.error, error: auth.error },
      { status: auth.status }
    )
  }

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: 'Service role key not configured', error: 'Internal server error' },
      { status: 500 }
    )
  }

  try {
    const { id } = await params
    const { searchParams } = new URL(request.url)
    const side = searchParams.get('side') === 'back' ? 'back' : 'front'

    const { data: doc, error } = await supabaseAdmin
      .from('visitor_documents')
      .select('front_image_url, back_image_url, file_url, file_name, document_type')
      .eq('id', id)
      .maybeSingle()

    if (error || !doc) {
      return NextResponse.json(
        { success: false, message: 'Document not found', error: 'Not found' },
        { status: 404 }
      )
    }

    const storedValue =
      side === 'back'
        ? doc.back_image_url || doc.file_url
        : doc.front_image_url || doc.file_url

    const url = await resolveSignedUrl(storedValue)
    if (!url) {
      return NextResponse.json(
        { success: false, message: 'Document file not available', error: 'Not found' },
        { status: 404 }
      )
    }

    await logAuditAction(
      'Document Viewed',
      'visitor_document',
      id,
      `Document ${doc.document_type} viewed via signed URL`
    )

    return NextResponse.json({ success: true, url, file_name: doc.file_name })
  } catch (err) {
    console.error('[documents/file] error:', err)
    return NextResponse.json(
      { success: false, message: 'Something went wrong. Please try again.', error: 'Internal server error' },
      { status: 500 }
    )
  }
}