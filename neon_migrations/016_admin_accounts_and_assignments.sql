-- Restore administrator assignment management and account controls.
BEGIN;

ALTER TABLE public.admin_audit_log
    DROP CONSTRAINT IF EXISTS admin_audit_log_action_check;
ALTER TABLE public.admin_audit_log
    ADD CONSTRAINT admin_audit_log_action_check
    CHECK (action IN (
        'role_changed',
        'counselor_assigned',
        'counselor_unassigned',
        'account_updated',
        'account_deleted'
    ));

CREATE OR REPLACE FUNCTION public.admin_set_user_role(
    p_target_user_id UUID,
    p_new_role TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off
AS $$
DECLARE
    v_old_role TEXT;
BEGIN
    IF public.current_app_role() IS DISTINCT FROM 'admin' THEN
        RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
    END IF;
    IF p_new_role NOT IN ('user', 'counselor') THEN
        RAISE EXCEPTION 'Only student and counselor roles can be assigned here' USING ERRCODE = '22023';
    END IF;

    SELECT p.role::text INTO v_old_role
    FROM public.profiles AS p
    WHERE p.id = p_target_user_id
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'User profile not found' USING ERRCODE = 'P0002';
    END IF;
    IF v_old_role = 'admin' THEN
        RAISE EXCEPTION 'Administrator roles cannot be changed here' USING ERRCODE = '42501';
    END IF;
    IF v_old_role = p_new_role THEN
        RETURN;
    END IF;

    UPDATE public.profiles
    SET role = p_new_role::public.user_role,
        counselor_access_requested = CASE
            WHEN p_new_role = 'counselor' THEN false
            ELSE counselor_access_requested
        END
    WHERE id = p_target_user_id;

    -- A role change invalidates assignments where the account no longer has
    -- the matching student/counselor role.
    IF p_new_role = 'counselor' THEN
        UPDATE public.counselor_assignments
        SET revoked_at = now()
        WHERE student_id = p_target_user_id AND revoked_at IS NULL;
    ELSE
        UPDATE public.counselor_assignments
        SET revoked_at = now()
        WHERE counselor_id = p_target_user_id AND revoked_at IS NULL;
    END IF;

    INSERT INTO public.admin_audit_log(actor_id, action, target_user_id, details)
    VALUES (
        auth.uid(),
        'role_changed',
        p_target_user_id,
        jsonb_build_object('from', v_old_role, 'to', p_new_role)
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_profile(
    p_target_user_id UUID,
    p_full_name TEXT,
    p_student_number TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off
AS $$
DECLARE
    v_role TEXT;
    v_full_name TEXT := NULLIF(trim(p_full_name), '');
    v_student_number TEXT := NULLIF(trim(p_student_number), '');
BEGIN
    IF public.current_app_role() IS DISTINCT FROM 'admin' THEN
        RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
    END IF;
    IF length(v_full_name) > 120 OR length(v_student_number) > 64 THEN
        RAISE EXCEPTION 'Name or student number is too long' USING ERRCODE = '22023';
    END IF;

    SELECT p.role::text INTO v_role
    FROM public.profiles AS p
    WHERE p.id = p_target_user_id
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'User profile not found' USING ERRCODE = 'P0002';
    END IF;
    IF v_role = 'admin' THEN
        RAISE EXCEPTION 'Administrator profiles cannot be edited here' USING ERRCODE = '42501';
    END IF;

    UPDATE public.profiles
    SET full_name = v_full_name,
        student_id = v_student_number
    WHERE id = p_target_user_id;

    INSERT INTO public.admin_audit_log(actor_id, action, target_user_id, details)
    VALUES (
        auth.uid(),
        'account_updated',
        p_target_user_id,
        jsonb_build_object('fields', jsonb_build_array('full_name', 'student_id'))
    );
    RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_user(p_target_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off
AS $$
DECLARE
    v_role TEXT;
BEGIN
    IF public.current_app_role() IS DISTINCT FROM 'admin' THEN
        RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
    END IF;

    SELECT p.role::text INTO v_role
    FROM public.profiles AS p
    WHERE p.id = p_target_user_id
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'User profile not found' USING ERRCODE = 'P0002';
    END IF;
    IF v_role = 'admin' OR p_target_user_id = auth.uid() THEN
        RAISE EXCEPTION 'Administrator accounts cannot be deleted here' USING ERRCODE = '42501';
    END IF;

    INSERT INTO public.admin_audit_log(actor_id, action, target_user_id, details)
    VALUES (
        auth.uid(),
        'account_deleted',
        p_target_user_id,
        jsonb_build_object('role', v_role)
    );

    -- Neon Auth user deletion cascades to the profile and the user's app data.
    DELETE FROM neon_auth."user" WHERE id = p_target_user_id;
    RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_user_role(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_update_profile(UUID, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_delete_user(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_user_role(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_profile(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(UUID) TO authenticated;

-- Re-enable only the administrator assignment workflow. Counselor self-assignment,
-- appointments and mood-consent management remain disabled.
GRANT EXECUTE ON FUNCTION public.admin_list_assignments() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_assign_student(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_unassign_student(UUID) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
