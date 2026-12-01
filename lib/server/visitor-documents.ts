import { supabaseAdmin } from '@/lib/supabase-admin'
import { ALLOWED_MIME_TYPES, MAX_FILE_SIZE } from '@/lib/types/document'

export const VISITOR_DOCUMENTS_BUCKET = 'visitor-documents'

const SIGNED_URL_TTL_SECONDS = 60 * 5 // 5 minutes

const EXTENSION_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
}

export interface DocumentValidationResult {
  valid: boolean
  error?: string
  mime_type?: string
  extension?: string
}

function hasPrefix(bytes: Uint8Array, offset: number, signature: number[]): boolean {
  if (bytes.length < offset + signature.length) return false
  for (let i = 0; i < signature.length; i++) {
    if (bytes[offset + i] !== signature[i]) return false
  }
  return true
}

/**
 * Detect the real content type from the file's magic bytes. This prevents a
 * client from spoofing a permitted MIME type while uploading arbitrary content
 * (e.g. HTML/SVG/JS disguised as image/png).
 * Returns null when the signature is not recognised.
 */
export function sniffContentType(bytes: Uint8Array): string | null {
  // JPEG: FF D8 FF
  if (hasPrefix(bytes, 0, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (hasPrefix(bytes, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png'
  // WebP: "RIFF" .... "WEBP"
  if (
    hasPrefix(bytes, 0, [0x52, 0x49, 0x46, 0x46]) &&
    hasPrefix(bytes, 8, [0x57, 0x45, 0x42, 0x50])
  ) {
    return 'image/webp'
  }
  // PDF: "%PDF-"
  if (hasPrefix(bytes, 0, [0x25, 0x50, 0x44, 0x46, 0x2d])) return 'application/pdf'
  return null
}

export function getExtensionForMime(mime: string): string | null {
  return EXTENSION_BY_MIME[mime] ?? null
}

/**
 * Validate an uploaded visitor document by size, declared MIME type, and the
 * actual file content (magic bytes). The declared MIME type and the detected
 * content type must agree and both must be in the allow-list.
 */
export async function validateVisitorDocument(file: File): Promise<DocumentValidationResult> {
  if (!file || file.size === 0) {
    return { valid: false, error: 'File is empty' }
  }

  if (file.size > MAX_FILE_SIZE) {
    return {
      valid: false,
      error: `File too large: ${(file.size / 1024 / 1024).toFixed(1)}MB. Maximum: ${
        MAX_FILE_SIZE / 1024 / 1024
      }MB`,
    }
  }

  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    return {
      valid: false,
      error: `Unsupported file type: ${file.type}. Allowed: ${ALLOWED_MIME_TYPES.join(', ')}`,
    }
  }

  const header = new Uint8Array(await file.slice(0, 16).arrayBuffer())
  const detected = sniffContentType(header)

  if (!detected) {
    return { valid: false, error: 'File content is not a recognised image or PDF' }
  }

  // Normalise image/jpg -> image/jpeg for comparison.
  const declared = file.type === 'image/jpg' ? 'image/jpeg' : file.type
  if (declared !== detected) {
    return {
      valid: false,
      error: `File content (${detected}) does not match its declared type (${file.type})`,
    }
  }

  const extension = getExtensionForMime(detected)
  if (!extension) {
    return { valid: false, error: 'Unsupported file type' }
  }

  return { valid: true, mime_type: detected, extension }
}

/**
 * Generate a storage object name that does not trust the user-provided
 * filename. The original (sanitised) name is only used as a display label.
 */
export function generateStoragePath(prefix: string, extension: string): string {
  const safePrefix = prefix
    .replace(/[^a-zA-Z0-9/_-]/g, '')
    .replace(/\.{2,}/g, '')
    .replace(/^\/+/, '')
    .replace(/\/+/g, '/')
  const random = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('')
  return `${safePrefix}/${random}.${extension}`
}

/**
 * Store a visitor document via the service-role client (bypasses storage RLS)
 * and return the opaque object path (NOT a public URL).
 */
export async function storeVisitorDocument(
  file: File,
  prefix: string
): Promise<{ path: string; mime_type: string; size: number }> {
  if (!supabaseAdmin) {
    throw new Error('Service role key not configured')
  }

  const validation = await validateVisitorDocument(file)
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid document')
  }

  const path = generateStoragePath(prefix, validation.extension!)

  const { error } = await supabaseAdmin.storage
    .from(VISITOR_DOCUMENTS_BUCKET)
    .upload(path, file, {
      contentType: validation.mime_type,
      upsert: false,
    })

  if (error) {
    throw new Error('Failed to store document')
  }

  return { path, mime_type: validation.mime_type!, size: file.size }
}

/**
 * Produce a short-lived signed URL for a stored object path. Only the server
 * (service-role) ever calls this, after authorising the requester.
 */
export async function signVisitorDocumentPath(
  path: string
): Promise<string | null> {
  if (!supabaseAdmin || !path) return null

  const { data, error } = await supabaseAdmin.storage
    .from(VISITOR_DOCUMENTS_BUCKET)
    .createSignedUrl(path, SIGNED_URL_TTL_SECONDS)

  if (error || !data?.signedUrl) return null
  return data.signedUrl
}

/**
 * Return the configured Supabase origin (e.g. https://proj.supabase.co) or
 * null when the env var is missing/invalid. Used to validate legacy URLs.
 */
function getConfiguredSupabaseOrigin(): string | null {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!raw) return null
  try {
    return new URL(raw).origin
  } catch {
    return null
  }
}

/**
 * Extract the storage object path from a stored DB value. Accepts either a bare
 * object path (new format) or a legacy public URL (old format) so historical
 * records keep working after the bucket is locked down.
 *
 * Full URLs are trusted ONLY when their origin matches the configured
 * NEXT_PUBLIC_SUPABASE_URL origin. External domains, other Supabase projects,
 * and malformed URLs are rejected — a URL is never trusted merely because it
 * contains "/visitor-documents/". Fails safe (bare paths only) when the
 * configured Supabase URL is missing/invalid.
 * Returns null for anything that does not resolve to a path inside the bucket.
 */
export function extractStoragePath(value: string | null | undefined): string | null {
  if (!value) return null

  // Bare object path (no URL scheme): accept if safe.
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
    return isSafePath(value) ? value : null
  }

  // Full URL: require a matching configured Supabase origin.
  const configuredOrigin = getConfiguredSupabaseOrigin()
  if (!configuredOrigin) return null

  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    return null
  }

  if (parsed.origin !== configuredOrigin) return null

  const marker = `/${VISITOR_DOCUMENTS_BUCKET}/`
  const urlIndex = parsed.pathname.indexOf(marker)
  if (urlIndex === -1) return null

  // Use the encoded pathname segment as-is (do not decode) so encoded
  // traversal cannot be smuggled in; storage treats it as a literal key.
  const candidate = parsed.pathname.slice(urlIndex + marker.length)
  return isSafePath(candidate) ? candidate : null
}

/**
 * Reject path traversal, absolute paths, and empty segments.
 */
export function isSafePath(path: string): boolean {
  if (!path || path.startsWith('/') || path.includes('..')) return false
  if (path.includes('\\')) return false
  const segments = path.split('/')
  if (segments.some((s) => s.length === 0)) return false
  // Allow only conservative object-name characters. Generated names use
  // [a-f0-9], prefixes use [a-z-], extensions are dotted; this also rejects
  // whitespace, control characters, and percent-encoding tricks.
  if (!/^[A-Za-z0-9/_.-]+$/.test(path)) return false
  return true
}

/**
 * Resolve a stored DB value (path or legacy public URL) to a short-lived signed
 * URL. Returns null when the value cannot be resolved safely.
 */
export async function resolveSignedUrl(
  value: string | null | undefined
): Promise<string | null> {
  const path = extractStoragePath(value)
  if (!path) return null
  return signVisitorDocumentPath(path)
}

/**
 * Resolve a mapped document's stored front/back values to short-lived signed
 * URLs and write them back onto the object so every consumer field
 * (document_url, front_image_url, file_url, back_image_url) is a usable signed
 * URL. Each distinct raw value is signed at most once per response via `cache`.
 */
export async function signDocumentFields(
  doc: Record<string, unknown>,
  cache: Map<string, string | null>
): Promise<void> {
  const frontRaw = (doc.front_image_url || doc.file_url || null) as string | null
  const backRaw = (doc.back_image_url || null) as string | null

  const sign = async (raw: string | null): Promise<string | null> => {
    if (!raw) return null
    if (cache.has(raw)) return cache.get(raw)!
    const signed = await resolveSignedUrl(raw)
    cache.set(raw, signed)
    return signed
  }

  const frontSigned = await sign(frontRaw)
  const backSigned = await sign(backRaw)

  doc.document_url = frontSigned
  doc.front_image_url = frontSigned
  doc.file_url = frontSigned
  doc.back_image_url = backSigned
}