-- Repair the counselor roster RPC used by the dashboard and trends endpoint.
-- This is safe to apply whether migration 013 was skipped or the Neon Data API
-- schema cache did not refresh after the function was created.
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
    WHERE p.role = 'user'::public.user_role
    ORDER BY p.full_name NULLS LAST, p.student_id;
END;
$$;

REVOKE ALL ON FUNCTION public.counselor_list_students() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.counselor_list_students() TO authenticated;

COMMIT;

-- Make a newly created/replaced RPC visible to Neon Data API immediately.
NOTIFY pgrst, 'reload schema';
