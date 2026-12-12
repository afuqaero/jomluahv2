-- Enable one narrowly scoped counselor alert: an exact "suicide" word match.
-- Alert rows never contain chat text, excerpts, or any other detected terms.
BEGIN;

-- Counselor reporting receives a mood label and score only. No journal content
-- is copied into the mood check-in table.
ALTER TABLE public.mood_checkins
    ADD COLUMN IF NOT EXISTS mood_label TEXT
    CHECK (mood_label IN ('Happy', 'Good', 'Okay', 'Sad'));
UPDATE public.mood_checkins
SET mood_label = CASE mood_score WHEN 5 THEN 'Happy' WHEN 4 THEN 'Good' WHEN 3 THEN 'Okay' ELSE 'Sad' END
WHERE mood_label IS NULL;

-- Backfill only the latest mood per student and Malaysia-local half-day from
-- existing journal metadata; diary titles, notes, tags, and images are untouched.
WITH ranked_journal_moods AS (
    SELECT j.user_id AS student_id,
           (j.timestamp AT TIME ZONE 'Asia/Kuala_Lumpur')::date AS checkin_date,
           CASE WHEN EXTRACT(HOUR FROM (j.timestamp AT TIME ZONE 'Asia/Kuala_Lumpur')) < 12
                THEN 'morning' ELSE 'evening' END AS period,
           j.mood AS mood_label,
           CASE j.mood WHEN 'Happy' THEN 5 WHEN 'Good' THEN 4 WHEN 'Okay' THEN 3 ELSE 2 END::SMALLINT AS mood_score,
           j.timestamp AS submitted_at,
           row_number() OVER (
               PARTITION BY j.user_id,
                 (j.timestamp AT TIME ZONE 'Asia/Kuala_Lumpur')::date,
                 CASE WHEN EXTRACT(HOUR FROM (j.timestamp AT TIME ZONE 'Asia/Kuala_Lumpur')) < 12
                      THEN 'morning' ELSE 'evening' END
               ORDER BY j.timestamp DESC
           ) AS row_num
    FROM public.journal_entries AS j
    WHERE j.mood IN ('Happy', 'Good', 'Okay', 'Sad')
)
INSERT INTO public.mood_checkins(student_id, checkin_date, period, mood_score, mood_label, submitted_at)
SELECT student_id, checkin_date, period, mood_score, mood_label, submitted_at
FROM ranked_journal_moods WHERE row_num = 1
ON CONFLICT (student_id, checkin_date, period) DO UPDATE SET
    mood_score = EXCLUDED.mood_score,
    mood_label = EXCLUDED.mood_label,
    submitted_at = EXCLUDED.submitted_at
WHERE public.mood_checkins.submitted_at < EXCLUDED.submitted_at;

DROP FUNCTION IF EXISTS public.counselor_get_mood_checkins(UUID, DATE, DATE);
CREATE FUNCTION public.counselor_get_mood_checkins(
    p_student_id UUID,
    p_from DATE,
    p_to DATE
)
RETURNS TABLE (checkin_date DATE, period TEXT, mood_score SMALLINT, mood_label TEXT, submitted_at TIMESTAMPTZ)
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
    SELECT m.checkin_date, m.period, m.mood_score, m.mood_label, m.submitted_at
    FROM public.mood_checkins AS m
    WHERE m.student_id = p_student_id AND m.checkin_date BETWEEN p_from AND p_to
    ORDER BY m.checkin_date, m.period;
END;
$$;
REVOKE ALL ON FUNCTION public.counselor_get_mood_checkins(UUID, DATE, DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.counselor_get_mood_checkins(UUID, DATE, DATE) TO authenticated;

ALTER TABLE public.counselor_safety_alerts
    DROP CONSTRAINT IF EXISTS counselor_safety_alerts_alert_category_check;
ALTER TABLE public.counselor_safety_alerts
    ADD CONSTRAINT counselor_safety_alerts_alert_category_check
    CHECK (alert_category IN ('urgent_concern', 'recurring_distress', 'suicide_keyword'));

CREATE OR REPLACE FUNCTION public.record_suicide_keyword_alert()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off
AS $$
DECLARE
    v_assigned_at TIMESTAMPTZ;
BEGIN
    IF public.current_app_role() IS DISTINCT FROM 'user' THEN
        RETURN;
    END IF;

    SELECT a.assigned_at INTO v_assigned_at
    FROM public.counselor_assignments AS a
    WHERE a.student_id = auth.uid() AND a.revoked_at IS NULL;
    IF v_assigned_at IS NULL THEN
        RETURN;
    END IF;

    INSERT INTO public.counselor_safety_alerts(student_id, alert_category, occurrence_count)
    VALUES (auth.uid(), 'suicide_keyword', 1)
    ON CONFLICT (student_id, alert_category) WHERE status = 'open'
    DO UPDATE SET occurrence_count = CASE
            WHEN public.counselor_safety_alerts.last_occurred_at < v_assigned_at THEN 1
            ELSE public.counselor_safety_alerts.occurrence_count + 1
        END,
        last_occurred_at = now(), updated_at = now();
END;
$$;

DROP FUNCTION IF EXISTS public.counselor_list_safety_alerts();
CREATE FUNCTION public.counselor_list_safety_alerts()
RETURNS TABLE (alert_id UUID, student_id UUID, student_name TEXT,
               occurrence_count INTEGER, first_occurred_at TIMESTAMPTZ,
               last_occurred_at TIMESTAMPTZ)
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
    SELECT al.id, al.student_id, p.full_name::text, al.occurrence_count,
           al.first_occurred_at, al.last_occurred_at
    FROM public.counselor_safety_alerts AS al
    JOIN public.counselor_assignments AS a ON a.student_id = al.student_id
    JOIN public.profiles AS p ON p.id = al.student_id
    WHERE al.alert_category = 'suicide_keyword'
      AND al.status = 'open'
      AND p.role = 'user'::public.user_role
      AND a.counselor_id = auth.uid()
      AND a.revoked_at IS NULL
      AND al.last_occurred_at >= a.assigned_at
    ORDER BY al.last_occurred_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.counselor_acknowledge_safety_alert(p_alert_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off
AS $$
BEGIN
    IF public.current_app_role() IS DISTINCT FROM 'counselor' THEN
        RAISE EXCEPTION 'Counselor access required' USING ERRCODE = '42501';
    END IF;
    UPDATE public.counselor_safety_alerts AS al
    SET status = 'acknowledged', acknowledged_at = now(), updated_at = now()
    WHERE al.id = p_alert_id
      AND al.alert_category = 'suicide_keyword'
      AND al.status = 'open'
      AND EXISTS (
          SELECT 1
          FROM public.counselor_assignments AS a
          WHERE a.student_id = al.student_id
            AND a.counselor_id = auth.uid()
            AND a.revoked_at IS NULL
            AND al.last_occurred_at >= a.assigned_at
      );
    RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.record_suicide_keyword_alert() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.counselor_list_safety_alerts() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.counselor_acknowledge_safety_alert(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_suicide_keyword_alert() TO authenticated;
GRANT EXECUTE ON FUNCTION public.counselor_list_safety_alerts() TO authenticated;
GRANT EXECUTE ON FUNCTION public.counselor_acknowledge_safety_alert(UUID) TO authenticated;

COMMIT;
