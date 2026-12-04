BEGIN;

DO $migration$
DECLARE
  v_function_definition text;
  v_role_check text :=
    'IF v_actor_role NOT IN (''Admin'', ''PA_TO_DIRECTOR'', ''PA_TO_CI'', ''PA_TO_COMMANDER'') THEN';
  v_role_check_with_host text :=
    'IF v_actor_role NOT IN (''Admin'', ''Host Employee'', ''PA_TO_DIRECTOR'', ''PA_TO_CI'', ''PA_TO_COMMANDER'') THEN';
  v_pa_validation_anchor text :=
    '-- Enforce p_pa_role matches the verified actor role.';
  v_host_ownership_check text := $host_check$
  IF v_actor_role = 'Host Employee' AND NOT EXISTS (
    SELECT 1
    FROM public.employees e
    WHERE e.user_id = p_actor_user_id
      AND e.id = v_visit_employee_id
  ) THEN
    RETURN QUERY SELECT 'authorization', p_visit_id, v_current_status,
      'Not authorized to manage this visitor';
    RETURN;
  END IF;

$host_check$;
BEGIN
  SELECT pg_get_functiondef(
    'public.update_visit_status_atomic(uuid, public.visit_status, uuid, text, text, text, text, boolean)'::regprocedure
  )
  INTO v_function_definition;

  IF v_function_definition IS NULL THEN
    RAISE EXCEPTION 'update_visit_status_atomic function was not found';
  END IF;

  IF length(v_function_definition) - length(replace(v_function_definition, v_role_check, '')) <> length(v_role_check) THEN
    RAISE EXCEPTION 'Expected pending-approval role check was not found exactly once';
  END IF;

  IF length(v_function_definition) - length(replace(v_function_definition, v_pa_validation_anchor, '')) <> length(v_pa_validation_anchor) THEN
    RAISE EXCEPTION 'Expected PA validation anchor was not found exactly once';
  END IF;

  v_function_definition := replace(v_function_definition, v_role_check, v_role_check_with_host);
  v_function_definition := replace(
    v_function_definition,
    v_pa_validation_anchor,
    v_host_ownership_check || v_pa_validation_anchor
  );

  EXECUTE v_function_definition;
END;
$migration$;

COMMIT;
