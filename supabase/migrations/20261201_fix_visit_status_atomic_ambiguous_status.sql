-- ============================================================================
-- CORRECTIVE MIGRATION (DRAFT — FOR DBA REVIEW; DO NOT AUTO-APPLY)
-- File: supabase/migrations/20261201_fix_visit_status_atomic_ambiguous_status.sql
-- ============================================================================
-- Purpose
--   1. Eliminate the runtime error:  column reference "status" is ambiguous
--      raised by public.update_visit_status_atomic(...).
--   2. Persist the PA_TO_COMMANDER liaison message for BOTH approval AND
--      rejection (the prior 8-arg body only persisted it on approval).
--   3. Re-assert least-privilege grants for the intended 8-arg signature.
--
-- Root cause of the ambiguity
--   The function declares RETURNS TABLE (outcome text, visit_id uuid,
--   status visit_status, message text). The OUT column name `status` becomes a
--   PL/pgSQL variable that collides with the `visits.status` column. Any
--   UNQUALIFIED `status` in a SELECT list / WHERE clause is then ambiguous.
--   The historically-applied build (20261024) used an unqualified
--   `SELECT status, employee_id INTO ...`, which fails at first execution.
--   plpgsql validates column resolution lazily (check_function_bodies only
--   checks syntax), so CREATE OR REPLACE succeeds and the error only surfaces
--   at runtime — which is why the live function is broken despite a clean
--   CREATE.
--
-- Fix strategy
--   * Qualify EVERY column reference with its table (visits.status,
--     visits.employee_id, visits.id, ...). The OUT column stays named `status`
--     so the existing client (lib/server/visit-status.ts -> rows[0].status)
--     keeps working.
--   * The SET target in `UPDATE ... SET status = ...` is always a column
--     (never a variable), so it is already unambiguous; it is left as-is.
--
-- Signature / overload note
--   Two overloads exist in the repo history:
--     7-arg: (uuid, visit_status, uuid, text, text, text, boolean)
--     8-arg: (uuid, visit_status, uuid, text, text, text, text, boolean)
--   The API (lib/server/visit-status.ts) calls the 8-arg form
--   (p_pa_commander_comment is always supplied). This migration replaces the
--   8-arg overload only. The 7-arg overload is OBSOLETE but is intentionally
--   NOT dropped here — dropping requires proof it is unused in the live DB
--   (see verification query at the bottom). Run that query first; drop the
--   7-arg overload in a separate, reviewed migration if it returns no rows
--   from live code paths.
--
-- Idempotency
--   CREATE OR REPLACE, ALTER FUNCTION, REVOKE and the DO block are all safe to
--   re-run. No data is modified. No table/column is dropped.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.update_visit_status_atomic(
  p_visit_id uuid,
  p_new_status visit_status,
  p_actor_user_id uuid DEFAULT NULL,
  p_rejection_reason text DEFAULT NULL,
  p_pa_comment text DEFAULT NULL,
  p_pa_commander_comment text DEFAULT NULL,
  p_pa_role text DEFAULT NULL,
  p_system_action boolean DEFAULT false
)
RETURNS TABLE (
  outcome text,
  visit_id uuid,
  status visit_status,
  message text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_current_status visit_status;
  v_visit_employee_id uuid;
  v_actor_role text;
  v_actor_employee_id uuid;
  v_actor_label text;
BEGIN
  -- -----------------------------------------------------------------------
  -- Resolve actor identity from trusted server-side table.
  -- Ordinary requests MUST have a verified actor. Null actors are only
  -- allowed when p_system_action = TRUE (explicit server-side kiosk pathway).
  -- -----------------------------------------------------------------------
  IF p_actor_user_id IS NOT NULL THEN
    SELECT ur.role INTO v_actor_role
    FROM public.user_roles ur
    WHERE ur.user_id = p_actor_user_id;

    IF v_actor_role IS NULL THEN
      RETURN QUERY SELECT 'authorization', NULL::uuid, NULL::visit_status,
        'Actor not found or has no role';
      RETURN;
    END IF;
    v_actor_label := p_actor_user_id::text;
  ELSIF p_system_action = true THEN
    -- System/kiosk pathway: only approved -> checked_in allowed.
    v_actor_role := 'SYSTEM';
    v_actor_label := 'system:kiosk';
  ELSE
    -- Null actor without system_action flag = unauthorized.
    RETURN QUERY SELECT 'authorization', NULL::uuid, NULL::visit_status,
      'Missing actor: null actor requires p_system_action = true';
    RETURN;
  END IF;

  -- Lock the visit row. All column references are table-qualified so the
  -- OUT variable `status` cannot make `status` ambiguous.
  SELECT visits.status, visits.employee_id
    INTO v_current_status, v_visit_employee_id
  FROM public.visits
  WHERE visits.id = p_visit_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'not_found', NULL::uuid, NULL::visit_status,
      'Visit not found';
    RETURN;
  END IF;

  -- PA host-mismatch authorization (authoritative mapping).
  IF v_actor_role IN ('PA_TO_DIRECTOR', 'PA_TO_CI', 'PA_TO_COMMANDER') THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.user_host_assignments uha
      WHERE uha.user_id = p_actor_user_id
        AND uha.employee_id = v_visit_employee_id
    ) THEN
      RETURN QUERY SELECT
        'authorization',
        p_visit_id,
        v_current_status,
        'Not authorized to manage this visitor';
      RETURN;
    END IF;
  END IF;

  -- Enforce p_pa_role matches the verified actor role.
  IF p_pa_role IS NOT NULL THEN
    IF v_actor_role = 'Admin' THEN
      RETURN QUERY SELECT 'authorization', p_visit_id, v_current_status,
        'Admin cannot set PA approval fields';
      RETURN;
    END IF;
    IF p_pa_role <> v_actor_role THEN
      RETURN QUERY SELECT 'authorization', p_visit_id, v_current_status,
        'p_pa_role does not match verified actor role';
      RETURN;
    END IF;
    IF p_pa_role NOT IN ('PA_TO_DIRECTOR', 'PA_TO_CI', 'PA_TO_COMMANDER') THEN
      RETURN QUERY SELECT 'authorization', p_visit_id, v_current_status,
        'Invalid p_pa_role value';
      RETURN;
    END IF;
  END IF;

  -- Validate transition and authorize by actor role.
  IF v_current_status = 'pending' THEN
    IF p_new_status NOT IN ('approved', 'rejected') THEN
      RETURN QUERY SELECT 'invalid_transition', p_visit_id, v_current_status,
        'Invalid transition from pending';
      RETURN;
    END IF;
    IF v_actor_role NOT IN ('Admin', 'PA_TO_DIRECTOR', 'PA_TO_CI', 'PA_TO_COMMANDER') THEN
      RETURN QUERY SELECT 'authorization', p_visit_id, v_current_status,
        'Role not authorized to approve or reject';
      RETURN;
    END IF;

  ELSIF v_current_status = 'approved' THEN
    IF p_new_status <> 'checked_in' THEN
      RETURN QUERY SELECT 'invalid_transition', p_visit_id, v_current_status,
        'Invalid transition from approved';
      RETURN;
    END IF;
    IF v_actor_role = 'SYSTEM' AND p_system_action = true THEN
      NULL;  -- kiosk check-in
    ELSIF v_actor_role NOT IN ('Admin', 'Receptionist', 'Security') THEN
      RETURN QUERY SELECT 'authorization', p_visit_id, v_current_status,
        'Role not authorized to check in';
      RETURN;
    END IF;

  ELSIF v_current_status = 'checked_in' THEN
    IF p_new_status <> 'checked_out' THEN
      RETURN QUERY SELECT 'invalid_transition', p_visit_id, v_current_status,
        'Invalid transition from checked_in';
      RETURN;
    END IF;
    IF v_actor_role NOT IN ('Admin', 'Receptionist', 'Security') THEN
      RETURN QUERY SELECT 'authorization', p_visit_id, v_current_status,
        'Role not authorized to check out';
      RETURN;
    END IF;

  ELSIF v_current_status IN ('rejected', 'checked_out') THEN
    RETURN QUERY SELECT 'invalid_transition', p_visit_id, v_current_status,
      'No further transitions allowed from terminal status';
    RETURN;

  ELSE
    RETURN QUERY SELECT 'invalid_transition', p_visit_id, v_current_status,
      'Unexpected current status';
    RETURN;
  END IF;

  -- -----------------------------------------------------------------------
  -- ALL VALIDATION PASSED -- perform the status update.
  -- -----------------------------------------------------------------------
  UPDATE public.visits
  SET status = p_new_status,
      updated_at = NOW()
  WHERE visits.id = p_visit_id;

  IF p_new_status = 'checked_in' THEN
    UPDATE public.visits SET check_in_time = NOW() WHERE visits.id = p_visit_id;
  ELSIF p_new_status = 'checked_out' THEN
    UPDATE public.visits SET check_out_time = NOW() WHERE visits.id = p_visit_id;
  ELSIF p_new_status = 'rejected' THEN
    UPDATE public.visits SET rejection_reason = p_rejection_reason WHERE visits.id = p_visit_id;
  ELSIF p_new_status = 'approved' THEN
    IF p_pa_role = 'PA_TO_DIRECTOR' THEN
      UPDATE public.visits
      SET pa_director_approved_at = NOW(),
          pa_director_approved_by = p_actor_user_id,
          pa_director_comment = p_pa_comment
      WHERE visits.id = p_visit_id;
    ELSIF p_pa_role = 'PA_TO_CI' THEN
      UPDATE public.visits
      SET pa_ci_approved_at = NOW(),
          pa_ci_approved_by = p_actor_user_id,
          pa_ci_comment = p_pa_comment
      WHERE visits.id = p_visit_id;
    END IF;
  END IF;

  -- PA_TO_COMMANDER liaison message: persist for BOTH approval and rejection.
  -- (Approval also stamps approved_at/approved_by; rejection keeps the message
  --  alongside the rejection_reason written above.)
  IF p_pa_role = 'PA_TO_COMMANDER' AND p_new_status IN ('approved', 'rejected') THEN
    UPDATE public.visits
    SET pa_commander_comment = p_pa_commander_comment,
        pa_commander_approved_at =
          CASE WHEN p_new_status = 'approved' THEN NOW() ELSE visits.pa_commander_approved_at END,
        pa_commander_approved_by =
          CASE WHEN p_new_status = 'approved' THEN p_actor_user_id ELSE visits.pa_commander_approved_by END
    WHERE visits.id = p_visit_id;
  END IF;

  -- Audit record (same transaction).
  INSERT INTO public.audit_logs (
    action, entity_type, entity_id, performed_by, details, ip_address, created_at
  )
  VALUES (
    'Visit Status Changed',
    'visit',
    p_visit_id::text,
    v_actor_label,
    jsonb_build_object(
      'from_status', v_current_status,
      'to_status', p_new_status,
      'actor_role', v_actor_role,
      'pa_role', p_pa_role,
      'system_action', p_system_action
    ),
    NULL,
    NOW()
  );

  -- Transactional outbox events (same transaction).
  IF p_new_status = 'approved' THEN
    INSERT INTO public.outbox (event_type, event_key, payload, status)
    VALUES (
      'qr_generate',
      'qr_generate:' || p_visit_id::text,
      jsonb_build_object('visitId', p_visit_id::text),
      'pending'
    )
    ON CONFLICT (event_key) DO NOTHING;

    INSERT INTO public.outbox (event_type, event_key, payload, status)
    VALUES (
      'approval_email',
      'approval_email:' || p_visit_id::text,
      jsonb_build_object('visitId', p_visit_id::text),
      'pending'
    )
    ON CONFLICT (event_key) DO NOTHING;
  END IF;

  INSERT INTO public.outbox (event_type, event_key, payload, status)
  VALUES (
    'status_notification',
    'status_notification:' || p_visit_id::text || ':' || p_new_status::text,
    jsonb_build_object('visitId', p_visit_id::text, 'status', p_new_status::text),
    'pending'
  )
  ON CONFLICT (event_key) DO NOTHING;

  RETURN QUERY SELECT 'success', p_visit_id, p_new_status, 'Status updated successfully';
  RETURN;
END;
$$;

-- ---------------------------------------------------------------------------
-- Ownership and least-privilege grants (8-arg signature only).
-- SECURITY DEFINER runs as owner (postgres), bypassing RLS for the visits
-- update; the service-role client also bypasses RLS independently.
--
-- OWNER TO postgres
--   * Necessary: the function is SECURITY DEFINER, so it executes with the
--     privileges of its owner. The original definition (20261024) already set
--     the owner to `postgres`; this statement re-asserts that invariant so the
--     function keeps running as a privileged, RLS-bypassing role. It is NOT
--     changed or removed here.
--   * Privileges required to run it: the applying role must be a superuser, or
--     a member of the `postgres` role (in Supabase the migration runs as
--     `postgres`, which satisfies this). A restricted DBA role that is neither
--     superuser nor a member of `postgres` will get
--     "must be owner of function" / "permission denied" and must run this
--     statement as `postgres`.
-- ---------------------------------------------------------------------------
ALTER FUNCTION public.update_visit_status_atomic(
  uuid, visit_status, uuid, text, text, text, text, boolean
) OWNER TO postgres;

REVOKE ALL ON FUNCTION public.update_visit_status_atomic(
  uuid, visit_status, uuid, text, text, text, text, boolean
) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.update_visit_status_atomic(
  uuid, visit_status, uuid, text, text, text, text, boolean
) FROM anon;

REVOKE ALL ON FUNCTION public.update_visit_status_atomic(
  uuid, visit_status, uuid, text, text, text, text, boolean
) FROM authenticated;

-- Grant EXECUTE to service_role ONLY (the role used by supabaseAdmin).
-- The enum type is schema-qualified (public.visit_status) to match the
-- function identity exactly. No grant is made to PUBLIC, anon or authenticated,
-- and nothing is granted on the obsolete 7-argument overload.
GRANT EXECUTE ON FUNCTION public.update_visit_status_atomic(
  uuid, public.visit_status, uuid, text, text, text, text, boolean
) TO service_role;

-- Outbox worker (lib/server/outbox-processor.ts) uses the service role too.
GRANT EXECUTE ON FUNCTION public.claim_outbox_events(integer, integer, text)
  TO service_role;

-- ---------------------------------------------------------------------------
-- PRE-APPLY VERIFICATION (run manually; do not execute the SELECTs below as
-- part of the migration — they are for the DBA to confirm state).
--
-- 1) Confirm the ambiguity is gone after apply: call the function once for a
--    known pending visit and confirm it returns an `outcome` row (no error).
--
-- 2) List overloads still present:
--    SELECT p.oid::regprocedure AS signature, pg_get_userbyid(p.proowner) AS owner
--    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
--    WHERE n.nspname = 'public' AND p.proname = 'update_visit_status_atomic';
--
-- 3) Prove the 7-arg overload is unused before dropping it in a later migration:
--    (search application code / API routes for a 7-argument call; the current
--     Next.js client always sends 8 arguments.)
-- ============================================================================