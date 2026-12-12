-- Limit counselor rosters, mood trends, and individual mood reports to the
-- students currently assigned to the signed-in counselor by an administrator.
BEGIN;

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
    JOIN public.counselor_assignments AS a
      ON a.student_id = p.id
     AND a.counselor_id = auth.uid()
     AND a.revoked_at IS NULL
    WHERE p.role = 'user'::public.user_role
    ORDER BY p.full_name NULLS LAST, p.student_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.counselor_get_mood_checkins(
    p_student_id UUID,
    p_from DATE,
    p_to DATE
)
RETURNS TABLE (
    checkin_date DATE,
    period TEXT,
    mood_score SMALLINT,
    mood_label TEXT,
    submitted_at TIMESTAMPTZ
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
    IF p_from IS NULL OR p_to IS NULL OR p_to < p_from OR p_to - p_from > 90 THEN
        RAISE EXCEPTION 'Choose a valid range of up to 90 days' USING ERRCODE = '22023';
    END IF;
    IF NOT EXISTS (
        SELECT 1
        FROM public.counselor_assignments AS a
        JOIN public.profiles AS p ON p.id = a.student_id
        WHERE a.student_id = p_student_id
          AND a.counselor_id = auth.uid()
          AND a.revoked_at IS NULL
          AND p.role = 'user'::public.user_role
    ) THEN
        RAISE EXCEPTION 'Student is not assigned to this counselor'
            USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT m.checkin_date, m.period, m.mood_score, m.mood_label, m.submitted_at
    FROM public.mood_checkins AS m
    JOIN public.counselor_assignments AS a
      ON a.student_id = m.student_id
     AND a.counselor_id = auth.uid()
     AND a.revoked_at IS NULL
    WHERE m.student_id = p_student_id
      AND m.checkin_date BETWEEN p_from AND p_to
    ORDER BY m.checkin_date, m.period;
END;
$$;

REVOKE ALL ON FUNCTION public.counselor_list_students() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.counselor_get_mood_checkins(UUID, DATE, DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.counselor_list_students() TO authenticated;
GRANT EXECUTE ON FUNCTION public.counselor_get_mood_checkins(UUID, DATE, DATE) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
