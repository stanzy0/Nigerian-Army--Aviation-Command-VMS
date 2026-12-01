import { describe, it, expect } from 'vitest'
import {
  sniffContentType,
  isSafePath,
  extractStoragePath,
  generateStoragePath,
  getExtensionForMime,
  validateVisitorDocument,
  VISITOR_DOCUMENTS_BUCKET,
} from '@/lib/server/visitor-documents'

function fileFromBytes(bytes: number[], type: string, name = 'doc'): File {
  return new File([new Uint8Array(bytes)], name, { type })
}

const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]
const PDF = [0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]

describe('sniffContentType', () => {
  it('detects JPEG/PNG/PDF signatures', () => {
    expect(sniffContentType(new Uint8Array(JPEG))).toBe('image/jpeg')
    expect(sniffContentType(new Uint8Array(PNG))).toBe('image/png')
    expect(sniffContentType(new Uint8Array(PDF))).toBe('application/pdf')
  })

  it('returns null for unrecognised content', () => {
    expect(sniffContentType(new Uint8Array([0x3c, 0x68, 0x74, 0x6d, 0x6c]))).toBeNull()
  })
})

describe('isSafePath', () => {
  it('accepts relative object paths inside the bucket', () => {
    expect(isSafePath('public-reg/abc.png')).toBe(true)
  })
  it('rejects traversal, absolute and backslash paths', () => {
    expect(isSafePath('../secret.png')).toBe(false)
    expect(isSafePath('/etc/passwd')).toBe(false)
    expect(isSafePath('a\\b.png')).toBe(false)
    expect(isSafePath('a//b.png')).toBe(false)
    expect(isSafePath('')).toBe(false)
  })
})

describe('extractStoragePath', () => {
  it('returns a bare path unchanged', () => {
    expect(extractStoragePath('staff-reg/xyz.pdf')).toBe('staff-reg/xyz.pdf')
  })
  it('extracts the path from a legacy public URL on the configured host', () => {
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL as string
    const url = `${base}/storage/v1/object/public/${VISITOR_DOCUMENTS_BUCKET}/staff-reg/xyz.pdf`
    expect(extractStoragePath(url)).toBe('staff-reg/xyz.pdf')
  })
  it('extracts the path from the configured project URL (env host)', () => {
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL as string
    const url = `${base}/storage/v1/object/public/${VISITOR_DOCUMENTS_BUCKET}/public-reg/a.png`
    expect(extractStoragePath(url)).toBe('public-reg/a.png')
  })
  it('rejects an external URL that merely contains /visitor-documents/', () => {
    const url = `https://evil.example.com/storage/v1/object/public/${VISITOR_DOCUMENTS_BUCKET}/staff-reg/xyz.pdf`
    expect(extractStoragePath(url)).toBeNull()
  })
  it('rejects a different Supabase project URL', () => {
    const url = `https://other-project.supabase.co/storage/v1/object/public/${VISITOR_DOCUMENTS_BUCKET}/staff-reg/xyz.pdf`
    expect(extractStoragePath(url)).toBeNull()
  })
  it('rejects traversal even inside a trusted URL', () => {
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL as string
    const url = `${base}/storage/v1/object/public/${VISITOR_DOCUMENTS_BUCKET}/../../etc/passwd`
    expect(extractStoragePath(url)).toBeNull()
  })
  it('rejects malformed URLs', () => {
    expect(extractStoragePath('http://')).toBeNull()
    expect(extractStoragePath('not a url at all')).toBeNull()
  })
  it('fails safe (bare paths only) when configured Supabase URL is missing', () => {
    const prev = process.env.NEXT_PUBLIC_SUPABASE_URL
    delete process.env.NEXT_PUBLIC_SUPABASE_URL
    try {
      const url = `https://proj.supabase.co/storage/v1/object/public/${VISITOR_DOCUMENTS_BUCKET}/staff-reg/xyz.pdf`
      expect(extractStoragePath(url)).toBeNull()
      // Bare paths still work.
      expect(extractStoragePath('staff-reg/xyz.pdf')).toBe('staff-reg/xyz.pdf')
    } finally {
      process.env.NEXT_PUBLIC_SUPABASE_URL = prev
    }
  })
  it('returns null for empty/invalid', () => {
    expect(extractStoragePath(null)).toBeNull()
    expect(extractStoragePath('')).toBeNull()
  })
})

describe('generateStoragePath', () => {
  it('ignores the user filename and uses a random name + safe extension', () => {
    const p = generateStoragePath('public-reg', 'png')
    expect(p).toMatch(/^public-reg\/[0-9a-f]{32}\.png$/)
  })
  it('strips traversal from the prefix', () => {
    const p = generateStoragePath('../../etc', 'pdf')
    expect(p.startsWith('/')).toBe(false)
    expect(p).not.toContain('..')
  })
})

describe('getExtensionForMime', () => {
  it('maps allowed mime types', () => {
    expect(getExtensionForMime('image/jpeg')).toBe('jpg')
    expect(getExtensionForMime('application/pdf')).toBe('pdf')
    expect(getExtensionForMime('text/html')).toBeNull()
  })
})

describe('validateVisitorDocument', () => {
  it('accepts a real JPEG', async () => {
    const res = await validateVisitorDocument(fileFromBytes(JPEG, 'image/jpeg'))
    expect(res.valid).toBe(true)
    expect(res.mime_type).toBe('image/jpeg')
  })

  it('rejects an oversized file', async () => {
    const big = new File([new Uint8Array(11 * 1024 * 1024)], 'big.pdf', { type: 'application/pdf' })
    const res = await validateVisitorDocument(big)
    expect(res.valid).toBe(false)
    expect(res.error).toMatch(/too large/i)
  })

  it('rejects a disallowed declared MIME type', async () => {
    const res = await validateVisitorDocument(fileFromBytes(PDF, 'text/html'))
    expect(res.valid).toBe(false)
  })

  it('rejects content that does not match the declared type (spoofing)', async () => {
    // Declared PNG but actually a PDF.
    const res = await validateVisitorDocument(fileFromBytes(PDF, 'image/png'))
    expect(res.valid).toBe(false)
    expect(res.error).toMatch(/does not match/i)
  })

  it('rejects unrecognised content', async () => {
    const res = await validateVisitorDocument(fileFromBytes([0x00, 0x01, 0x02], 'image/png'))
    expect(res.valid).toBe(false)
  })
})