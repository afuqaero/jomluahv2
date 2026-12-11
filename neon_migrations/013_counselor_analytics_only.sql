-- Counsellor scope reset: analytics and report generation only.
-- The earlier consent, assignment, appointment, and safety-alert migrations are
-- kept as schema history. This migration removes their active API access.
BEGIN;

CREATE OR REPLACE FUNCTION public.can_current_counselor_view_mood(
    p_student_id UUID,
    p_submitted_at TIMESTAMPTZ
)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off
AS $$
    SELECT public.current_app_role() = 'counselor'
       AND EXISTS (
            SELECT 1
            FROM public.profiles AS p
            WHERE p.id = p_student_id
              AND p.role = 'user'::public.user_role
       )
$$;

CREATE OR REPLACE FUNCTION public.counselor_list_students()
RETURNS TABLE (
    student_id UUID,
    full_name TEXT,
    student_number TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off
AS $$
BEGIN
    IF public.current_app_role() IS DISTINCT FROM 'counselor' THEN
        RAISE EXCEPTION 'Counselor access required' USING ERRCODE = '42501';
    END IF;
    RETURN QUERY
    SELECT p.id, p.full_name::text, p.student_id::text
    FROM public.profiles AS p
    WHERE p.role = 'user'::public.user_role
    ORDER BY p.full_name NULLS LAST, p.student_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.counselor_get_mood_checkins(
    p_student_id UUID,
    p_from DATE,
    p_to DATE
)
RETURNS TABLE (checkin_date DATE, period TEXT, mood_score SMALLINT, submitted_at TIMESTAMPTZ)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off
AS $$
BEGIN
    IF public.current_app_role() IS DISTINCT FROM 'counselor' THEN
        RAISE EXCEPTION 'Counselor access required' USING ERRCODE = '42501';
    END IF;
    IF p_from IS NULL OR p_to IS NULL OR p_to < p_from OR p_to - p_from > 90 THEN
        RAISE EXCEPTION 'Choose a valid range of up to 90 days' USING ERRCODE = '22023';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.profiles AS p
        WHERE p.id = p_student_id AND p.role = 'user'::public.user_role
    ) THEN
        RAISE EXCEPTION 'Student profile not found' USING ERRCODE = 'P0002';
    END IF;

    RETURN QUERY
    SELECT m.checkin_date, m.period, m.mood_score, m.submitted_at
    FROM public.mood_checkins AS m
    WHERE m.student_id = p_student_id
      AND m.checkin_date BETWEEN p_from AND p_to
    ORDER BY m.checkin_date, m.period;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_user_role(p_target_user_id UUID, p_new_role TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off
AS $$
DECLARE
    v_old_role TEXT;
    v_staff_request BOOLEAN;
BEGIN
    IF public.current_app_role() IS DISTINCT FROM 'admin' THEN
        RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
    END IF;
    IF p_new_role NOT IN ('user', 'counselor') THEN
        RAISE EXCEPTION 'Only student and counselor roles can be assigned here' USING ERRCODE = '22023';
    END IF;
    SELECT p.role::text, p.counselor_access_requested INTO v_old_role, v_staff_request
    FROM public.profiles AS p WHERE p.id = p_target_user_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'User profile not found' USING ERRCODE = 'P0002'; END IF;
    IF v_old_role = 'admin' THEN
        RAISE EXCEPTION 'Administrator roles can only be managed through a trusted database operation' USING ERRCODE = '42501';
    END IF;
    IF p_new_role = 'counselor' AND NOT v_staff_request THEN
        RAISE EXCEPTION 'Only accounts registered through counselor staff registration can be made counselors' USING ERRCODE = '42501';
    END IF;
    IF v_old_role = p_new_role THEN RETURN; END IF;

    UPDATE public.profiles
    SET role = p_new_role::public.user_role,
        counselor_access_requested = CASE WHEN p_new_role = 'counselor' THEN false ELSE counselor_access_requested END
    WHERE id = p_target_user_id;

    INSERT INTO public.admin_audit_log(actor_id, action, target_user_id, details)
    VALUES (auth.uid(), 'role_changed', p_target_user_id, jsonb_build_object('from', v_old_role, 'to', p_new_role));
END;
$$;

REVOKE ALL ON FUNCTION public.can_current_counselor_view_mood(UUID, TIMESTAMPTZ) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.counselor_list_students() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.counselor_get_mood_checkins(UUID, DATE, DATE) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_list_assignments() FROM PUBLIC, authenticated;
REVOKE ALL ON FUNCTION public.admin_assign_student(UUID, UUID) FROM PUBLIC, authenticated;
REVOKE ALL ON FUNCTION public.admin_unassign_student(UUID) FROM PUBLIC, authenticated;
REVOKE ALL ON FUNCTION public.counselor_list_assigned_students() FROM PUBLIC, authenticated;
REVOKE ALL ON FUNCTION public.counselor_list_available_students() FROM PUBLIC, authenticated;
REVOKE ALL ON FUNCTION public.counselor_assign_available_student(UUID) FROM PUBLIC, authenticated;
REVOKE ALL ON FUNCTION public.counselor_list_appointments(TIMESTAMPTZ, TIMESTAMPTZ) FROM PUBLIC, authenticated;
REVOKE ALL ON FUNCTION public.counselor_create_appointment(UUID, TIMESTAMPTZ, TIMESTAMPTZ, TEXT) FROM PUBLIC, authenticated;
REVOKE ALL ON FUNCTION public.counselor_cancel_appointment(UUID) FROM PUBLIC, authenticated;
REVOKE ALL ON FUNCTION public.student_set_mood_sharing(BOOLEAN, TEXT) FROM PUBLIC, authenticated;
REVOKE ALL ON FUNCTION public.student_set_safety_alert_consent(BOOLEAN) FROM PUBLIC, authenticated;
REVOKE ALL ON FUNCTION public.record_counselor_safety_signal(TEXT) FROM PUBLIC, authenticated;
REVOKE ALL ON FUNCTION public.counselor_list_safety_alerts() FROM PUBLIC, authenticated;
REVOKE ALL ON FUNCTION public.counselor_acknowledge_safety_alert(UUID) FROM PUBLIC, authenticated;

GRANT EXECUTE ON FUNCTION public.can_current_counselor_view_mood(UUID, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION public.counselor_list_students() TO authenticated;
GRANT EXECUTE ON FUNCTION public.counselor_get_mood_checkins(UUID, DATE, DATE) TO authenticated;

COMMIT;
