-- Contact details a student chooses to share with their assigned counsellor.
-- They live apart from profiles so the AI companion never reads them.
BEGIN;

CREATE TABLE IF NOT EXISTS public.student_details (
    student_id UUID PRIMARY KEY REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 120),
    phone TEXT NOT NULL CHECK (phone ~ '^\+[0-9]{8,15}$'),
    faculty TEXT NOT NULL CHECK (char_length(btrim(faculty)) BETWEEN 2 AND 120),
    guardian_name TEXT NOT NULL CHECK (char_length(btrim(guardian_name)) BETWEEN 2 AND 120),
    guardian_relationship TEXT NOT NULL CHECK (char_length(btrim(guardian_relationship)) BETWEEN 2 AND 40),
    guardian_phone TEXT NOT NULL CHECK (guardian_phone ~ '^\+[0-9]{8,15}$'),
    -- A row exists only while the student agrees to share. Deleting it withdraws that.
    consented_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.student_details ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.student_details FROM PUBLIC, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_details TO authenticated;

DROP POLICY IF EXISTS student_details_manage_own ON public.student_details;
CREATE POLICY student_details_manage_own ON public.student_details
    FOR ALL TO authenticated
    USING ((SELECT auth.uid()) = student_id)
    WITH CHECK ((SELECT auth.uid()) = student_id AND public.current_app_role() = 'user');

-- The roster now shows the full name when the student has shared it, and the faculty.
DROP FUNCTION IF EXISTS public.counselor_list_students();
CREATE FUNCTION public.counselor_list_students()
RETURNS TABLE (student_id UUID, full_name TEXT, student_number TEXT, faculty TEXT)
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
    SELECT p.id, COALESCE(d.full_name, p.full_name)::text, p.student_id::text, d.faculty
    FROM public.profiles AS p
    JOIN public.counselor_assignments AS a
      ON a.student_id = p.id
     AND a.counselor_id = auth.uid()
     AND a.revoked_at IS NULL
    LEFT JOIN public.student_details AS d ON d.student_id = p.id
    WHERE p.role = 'user'::public.user_role
    ORDER BY COALESCE(d.full_name, p.full_name) NULLS LAST, p.student_id;
END;
$$;

-- One assigned student's details. Email, age and gender are covered by the same
-- agreement, so they stay empty until the student has shared their details.
CREATE OR REPLACE FUNCTION public.counselor_get_student_details(p_student_id UUID)
RETURNS TABLE (
    student_id UUID,
    preferred_name TEXT,
    student_number TEXT,
    full_name TEXT,
    faculty TEXT,
    phone TEXT,
    email TEXT,
    age INTEGER,
    gender TEXT,
    guardian_name TEXT,
    guardian_relationship TEXT,
    guardian_phone TEXT,
    shared_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ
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
    SELECT p.id, p.full_name::text, p.student_id::text,
           d.full_name, d.faculty, d.phone,
           CASE WHEN d.student_id IS NOT NULL THEN p.email::text END,
           CASE WHEN d.student_id IS NOT NULL THEN p.age END,
           CASE WHEN d.student_id IS NOT NULL THEN p.gender::text END,
           d.guardian_name, d.guardian_relationship, d.guardian_phone,
           d.consented_at, d.updated_at
    FROM public.profiles AS p
    JOIN public.counselor_assignments AS a
      ON a.student_id = p.id
     AND a.counselor_id = auth.uid()
     AND a.revoked_at IS NULL
    LEFT JOIN public.student_details AS d ON d.student_id = p.id
    WHERE p.id = p_student_id
      AND p.role = 'user'::public.user_role;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Student is not assigned to this counselor' USING ERRCODE = '42501';
    END IF;
END;
$$;

-- A student may know who their own counsellor is, by name only.
CREATE OR REPLACE FUNCTION public.student_get_counselor()
RETURNS TABLE (counselor_name TEXT, assigned_at TIMESTAMPTZ)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off
AS $$
    SELECT c.full_name::text, a.assigned_at
    FROM public.counselor_assignments AS a
    JOIN public.profiles AS c
      ON c.id = a.counselor_id AND c.role = 'counselor'::public.user_role
    WHERE a.student_id = auth.uid() AND a.revoked_at IS NULL
$$;

REVOKE ALL ON FUNCTION public.student_get_counselor() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.counselor_list_students() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.counselor_get_student_details(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.student_get_counselor() TO authenticated;
GRANT EXECUTE ON FUNCTION public.counselor_list_students() TO authenticated;
GRANT EXECUTE ON FUNCTION public.counselor_get_student_details(UUID) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
