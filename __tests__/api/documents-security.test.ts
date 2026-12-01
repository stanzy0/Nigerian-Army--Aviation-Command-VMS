import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

const mockRequireRole = vi.hoisted(() => vi.fn())
const mockStore = vi.hoisted(() => vi.fn())
const mockResolve = vi.hoisted(() => vi.fn())
const mockFrom = vi.hoisted(() => vi.fn())
const mockLogAudit = vi.hoisted(() => vi.fn().mockResolvedValue(undefined))

vi.mock('@/lib/auth-helpers', () => ({ requireRole: mockRequireRole }))
vi.mock('@/lib/demo', () => ({ isDemoMode: () => false }))
vi.mock('@/lib/server/audit', () => ({ logAuditAction: mockLogAudit }))
vi.mock('@/lib/supabase-admin', () => ({ supabaseAdmin: { from: mockFrom } }))
vi.mock('@/lib/server/visitor-documents', () => ({
  storeVisitorDocument: mockStore,
  resolveSignedUrl: mockResolve,
  extractStoragePath: (v: string | null) => (v && !v.includes('..') ? v : null),
  VISITOR_DOCUMENTS_BUCKET: 'visitor-documents',
}))

import { POST as uploadDoc } from '@/app/api/documents/upload/route'
import { GET as getDocFile } from '@/app/api/documents/[id]/file/route'

const BASE = 'http://localhost:3000'

function authed(status: number, userId = 'u1') {
  return status === 200
    ? { authorized: true, userId, userEmail: 'a@b.c' }
    : { authorized: false, error: status === 401 ? 'Unauthorized' : 'Access denied', status }
}

function uploadRequest(file: File, prefix = 'public-reg') {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('prefix', prefix)
  const req = new NextRequest(new URL('/api/documents/upload', BASE), { method: 'POST' })
  // jsdom's Request cannot serialise multipart bodies; stub formData() directly.
  Object.defineProperty(req, 'formData', { value: async () => fd })
  return req
}

const params = (id: string) => ({ params: Promise.resolve({ id }) })

describe('POST /api/documents/upload', () => {
  beforeEach(() => vi.clearAllMocks())

  it('denies anonymous uploads (401)', async () => {
    mockRequireRole.mockResolvedValue(authed(401))
    const res = await uploadDoc(uploadRequest(new File(['x'], 'x.png', { type: 'image/png' })))
    expect(res.status).toBe(401)
    expect(mockStore).not.toHaveBeenCalled()
  })

  it('denies unprivileged roles (403)', async () => {
    mockRequireRole.mockResolvedValue(authed(403))
    const res = await uploadDoc(uploadRequest(new File(['x'], 'x.png', { type: 'image/png' })))
    expect(res.status).toBe(403)
  })

  it('stores a valid document for an authorised Receptionist and returns a path (no public URL)', async () => {
    mockRequireRole.mockResolvedValue(authed(200, 'receptionist-valid'))
    mockStore.mockResolvedValue({ path: 'public-reg/abc.png', mime_type: 'image/png', size: 10 })

    const res = await uploadDoc(uploadRequest(new File(['x'], 'x.png', { type: 'image/png' })))
    expect(res.status).toBe(201)
    const body = await res.json()
    expect(body.data.path).toBe('public-reg/abc.png')
    expect(JSON.stringify(body)).not.toContain('storage/v1/object/public')
  })

  it('rejects invalid content with 400', async () => {
    mockRequireRole.mockResolvedValue(authed(200, 'receptionist-invalid'))
    mockStore.mockRejectedValue(new Error('File content (application/pdf) does not match its declared type (image/png)'))

    const res = await uploadDoc(uploadRequest(new File(['x'], 'x.png', { type: 'image/png' })))
    expect(res.status).toBe(400)
  })

  it('returns 429 when the per-user upload limit is exceeded', async () => {
    mockRequireRole.mockResolvedValue(authed(200, 'receptionist-ratelimit'))
    mockStore.mockResolvedValue({ path: 'public-reg/abc.png', mime_type: 'image/png', size: 10 })

    let last: Response | undefined
    // The limiter allows 10 requests per 60s window per identity.
    for (let i = 0; i < 11; i++) {
      last = await uploadDoc(uploadRequest(new File(['x'], 'x.png', { type: 'image/png' })))
    }
    expect(last!.status).toBe(429)
    expect(last!.headers.get('Retry-After')).toBeTruthy()
  })
})

describe('GET /api/documents/[id]/file', () => {
  beforeEach(() => vi.clearAllMocks())

  it('denies anonymous reads (401)', async () => {
    mockRequireRole.mockResolvedValue(authed(401))
    const res = await getDocFile(new NextRequest(new URL('/api/documents/d1/file', BASE)), params('d1'))
    expect(res.status).toBe(401)
    expect(mockResolve).not.toHaveBeenCalled()
  })

  it('denies PA and Host Employee roles (403)', async () => {
    mockRequireRole.mockResolvedValue(authed(403))
    const res = await getDocFile(new NextRequest(new URL('/api/documents/d1/file', BASE)), params('d1'))
    expect(res.status).toBe(403)
  })

  it('returns a short-lived signed URL for an authorised Security user', async () => {
    mockRequireRole.mockResolvedValue(authed(200))
    const c: Record<string, unknown> = {}
    c.select = vi.fn().mockReturnValue(c)
    c.eq = vi.fn().mockReturnValue(c)
    c.maybeSingle = vi.fn().mockResolvedValue({
      data: { front_image_url: 'staff-reg/x.png', back_image_url: null, file_url: 'staff-reg/x.png', file_name: 'x.png', document_type: 'National ID' },
      error: null,
    })
    mockFrom.mockReturnValue(c)
    mockResolve.mockResolvedValue('https://proj.supabase.co/storage/v1/object/sign/visitor-documents/staff-reg/x.png?token=short')

    const res = await getDocFile(new NextRequest(new URL('/api/documents/d1/file', BASE)), params('d1'))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.url).toContain('token=short')
  })

  it('returns 404 when the document has no resolvable file (guessed path cannot bypass)', async () => {
    mockRequireRole.mockResolvedValue(authed(200))
    const c: Record<string, unknown> = {}
    c.select = vi.fn().mockReturnValue(c)
    c.eq = vi.fn().mockReturnValue(c)
    c.maybeSingle = vi.fn().mockResolvedValue({ data: null, error: { message: 'not found' } })
    mockFrom.mockReturnValue(c)

    const res = await getDocFile(new NextRequest(new URL('/api/documents/missing/file', BASE)), params('missing'))
    expect(res.status).toBe(404)
    expect(mockResolve).not.toHaveBeenCalled()
  })
})