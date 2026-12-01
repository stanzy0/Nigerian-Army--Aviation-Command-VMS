import { NextRequest, NextResponse } from 'next/server'
import { requireRole } from '@/lib/auth-helpers'
import { storeVisitorDocument } from '@/lib/server/visitor-documents'
import { logAuditAction } from '@/lib/server/audit'
import { isDemoMode } from '@/lib/demo'
import { checkRateLimit, rateLimitResponse } from '@/lib/server/rate-limit'

// Visitor documents are uploaded through the server (service-role) so the
// storage bucket can stay private. Anonymous and unprivileged clients can
// never write to the bucket directly.
export async function POST(request: NextRequest) {
  if (isDemoMode()) {
    return NextResponse.json({ success: true, data: { path: 'demo/document.pdf' } })
  }

  const auth = await requireRole(['Admin', 'Receptionist'])
  if (!auth.authorized) {
    return NextResponse.json(
      { success: false, message: auth.error, error: auth.error },
      { status: auth.status }
    )
  }

  // Rate-limit per authenticated user (falls back to IP only if no user id).
  // Fail closed: if the limiter rejects, no upload is processed.
  const rateLimit = checkRateLimit(request, `doc-upload:${auth.userId ?? 'anon'}`)
  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit.resetAt)
  }

  try {
    const formData = await request.formData()
    const file = formData.get('file')
    const prefixRaw = formData.get('prefix')

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { success: false, message: 'A file is required', error: 'Missing file' },
        { status: 400 }
      )
    }

    // Restrict the prefix to a small set of server-controlled namespaces so a
    // caller cannot choose an arbitrary object path.
    const allowedPrefixes = ['public-reg', 'staff-reg', 'reception']
    const prefix = allowedPrefixes.includes(String(prefixRaw)) ? String(prefixRaw) : 'reception'

    const stored = await storeVisitorDocument(file, prefix)

    await logAuditAction(
      'Document Uploaded',
      'visitor_document',
      stored.path,
      `Visitor document uploaded (${stored.mime_type}, ${stored.size} bytes)`
    )

    // Return the opaque object path only — never a public URL.
    return NextResponse.json(
      { success: true, data: { path: stored.path, mime_type: stored.mime_type, size: stored.size } },
      { status: 201 }
    )
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upload failed'
    console.error('[documents/upload] error:', message)
    // Validation errors are user-facing (4xx); everything else is 500.
    const isValidation = /file|type|size|content|recognised|match/i.test(message)
    return NextResponse.json(
      { success: false, message: isValidation ? message : 'Something went wrong. Please try again.', error: isValidation ? message : 'Internal server error' },
      { status: isValidation ? 400 : 500 }
    )
  }
}