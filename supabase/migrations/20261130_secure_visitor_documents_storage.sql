-- ============================================================================
-- Secure visitor-documents storage
-- File: supabase/migrations/20261130_secure_visitor_documents_storage.sql
--
-- Removes the PUBLIC read/write policies on the visitor-documents bucket that
-- exposed visitor identity documents to unauthenticated users, and guarantees
-- the bucket is private.
--
-- Architecture after this migration:
--   * All uploads go through the server (service-role) via
--     POST /api/documents/upload with content/MIME/size validation.
--   * All reads go through an authorised server endpoint that returns a
--     short-lived signed URL (GET /api/documents/[id]/file).
--   * The browser never receives the service-role key and never touches the
--     bucket directly.
--   * No PUBLIC or anon policies remain on storage.objects for this bucket.
-- ============================================================================

-- 1. Ensure the bucket is private (defensive; the original definition was
--    already private, but the public policies defeated it).
UPDATE storage.buckets
SET public = false
WHERE id = 'visitor-documents';

-- 2. Drop the public policies identified in
--    20260730_add_public_storage_policies.sql by their exact names.
DROP POLICY IF EXISTS "Public can upload documents for registration" ON storage.objects;
DROP POLICY IF EXISTS "Public can view visitor documents" ON storage.objects;

-- 3. Defensive: ensure no other PUBLIC/anon policy grants access to the
--    bucket. (Roles authenticated/Admin/Receptionist/Security policies from
--    20260722 are intentionally left in place as defence-in-depth; they are
--    role-scoped and unused by the service-role server flow.)
DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND (roles::text ILIKE '%public%' OR roles::text ILIKE '%anon%')
      AND (qual ILIKE '%visitor-documents%' OR with_check ILIKE '%visitor-documents%')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', pol.policyname);
  END LOOP;
END $$;

-- 4. NOTE: No table-wide REVOKE is performed here. Supabase grants anon/
--    authenticated table privileges on storage.objects and relies on RLS
--    policies per bucket. With the permissive public policies removed above,
--    RLS denies all anon/authenticated access to visitor-documents while other
--    public buckets (branding, visitor-photos) remain unaffected. All server
--    access uses the service-role, which bypasses RLS.