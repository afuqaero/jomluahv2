-- Safety alerts become cases: new (open), seen, contacted, resolved, with a
-- history of who did what. Still no chat or diary text in any of these tables.
BEGIN;

ALTER TABLE public.counselor_safety_alerts
    ADD COLUMN IF NOT EXISTS resolution TEXT
        CHECK (resolution IN ('safe', 'referred', 'false_alarm')),
    ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS follow_up_on DATE;
ALTER TABLE public.counselor_safety_alerts
    DROP CONSTRAINT IF EXISTS counselor_safety_alerts_status_check;
-- 'acknowledged' stays for alerts closed before this migration.
ALTER TABLE public.counselor_safety_alerts
    ADD CONSTRAINT counselor_safety_alerts_status_check
    CHECK (status IN ('open', 'seen', 'contacted', 'resolved', 'acknowledged'));

-- One unresolved case per student: a new risk brings the same case back to the top.
DROP INDEX IF EXISTS public.counselor_safety_alerts_one_open_category_idx;
CREATE UNIQUE INDEX IF NOT EXISTS counselor_safety_alerts_one_active_category_idx
    ON public.counselor_safety_alerts(student_id, alert_category)
    WHERE status IN ('open', 'seen', 'contacted');

CREATE TABLE IF NOT EXISTS public.counselor_alert_events (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    alert_id UUID NOT NULL REFERENCES public.counselor_safety_alerts(id) ON DELETE CASCADE,
    actor_id UUID REFERENCES neon_auth."user"(id) ON DELETE SET NULL,
    action TEXT NOT NULL CHECK (action IN ('raised', 'seen', 'contact', 'note', 'resolved')),
    contact_with TEXT CHECK (contact_with IN ('student', 'guardian', 'other')),
    outcome TEXT CHECK (outcome IN ('reached', 'no_answer', 'message_sent')),
    note TEXT CHECK (char_length(note) <= 1000),
    follow_up_on DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT counselor_alert_events_contact_complete
        CHECK ((action = 'contact') = (contact_with IS NOT NULL AND outcome IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS counselor_alert_events_alert_idx
    ON public.counselor_alert_events(alert_id, id);
ALTER TABLE public.counselor_alert_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.counselor_alert_events FROM PUBLIC, authenticated;

CREATE OR REPLACE FUNCTION public.record_suicide_keyword_alert()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off
AS $$
DECLARE
    v_assigned_at TIMESTAMPTZ;
    v_alert_id UUID;
    v_was TEXT;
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

    SELECT al.status INTO v_was
    FROM public.counselor_safety_alerts AS al
    WHERE al.student_id = auth.uid()
      AND al.alert_category = 'suicide_keyword'
      AND al.status IN ('open', 'seen', 'contacted')
    FOR UPDATE;

    INSERT INTO public.counselor_safety_alerts(student_id, alert_category, occurrence_count)
    VALUES (auth.uid(), 'suicide_keyword', 1)
    ON CONFLICT (student_id, alert_category) WHERE status IN ('open', 'seen', 'contacted')
    DO UPDATE SET occurrence_count = CASE
            WHEN public.counselor_safety_alerts.last_occurred_at < v_assigned_at THEN 1
            ELSE public.counselor_safety_alerts.occurrence_count + 1
        END,
        status = 'open', last_occurred_at = now(), updated_at = now()
    RETURNING id INTO v_alert_id;

    -- Log the first signal and any that reopens a case, not every message in between.
    IF v_was IS DISTINCT FROM 'open' THEN
        INSERT INTO public.counselor_alert_events(alert_id, action) VALUES (v_alert_id, 'raised');
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.counselor_list_alert_cases()
RETURNS TABLE (
    alert_id UUID,
    student_id UUID,
    student_name TEXT,
    student_phone TEXT,
    guardian_name TEXT,
    guardian_relationship TEXT,
    guardian_phone TEXT,
    status TEXT,
    resolution TEXT,
    occurrence_count INTEGER,
    first_occurred_at TIMESTAMPTZ,
    last_occurred_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,
    follow_up_on DATE,
    events JSONB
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
    SELECT al.id, al.student_id, COALESCE(d.full_name, p.full_name)::text,
           d.phone, d.guardian_name, d.guardian_relationship, d.guardian_phone,
           al.status, al.resolution, al.occurrence_count,
           al.first_occurred_at, al.last_occurred_at,
           COALESCE(al.resolved_at, al.acknowledged_at), al.follow_up_on,
           COALESCE((
               SELECT jsonb_agg(jsonb_build_object(
                   'id', e.id, 'action', e.action, 'contact_with', e.contact_with,
                   'outcome', e.outcome, 'note', e.note, 'follow_up_on', e.follow_up_on, 'at', e.created_at,
                   'by', actor.full_name, 'mine', e.actor_id = auth.uid()
               ) ORDER BY e.id)
               FROM public.counselor_alert_events AS e
               LEFT JOIN public.profiles AS actor ON actor.id = e.actor_id
               WHERE e.alert_id = al.id AND e.created_at >= a.assigned_at
           ), '[]'::jsonb)
    FROM public.counselor_safety_alerts AS al
    JOIN public.counselor_assignments AS a
      ON a.student_id = al.student_id
     AND a.counselor_id = auth.uid()
     AND a.revoked_at IS NULL
    JOIN public.profiles AS p
      ON p.id = al.student_id AND p.role = 'user'::public.user_role
    LEFT JOIN public.student_details AS d ON d.student_id = al.student_id
    WHERE al.alert_category = 'suicide_keyword'
      AND al.last_occurred_at >= a.assigned_at
    ORDER BY al.status IN ('resolved', 'acknowledged'), al.last_occurred_at DESC
    LIMIT 200;
END;
$$;

CREATE OR REPLACE FUNCTION public.counselor_update_alert_case(
    p_alert_id UUID,
    p_action TEXT,
    p_contact_with TEXT DEFAULT NULL,
    p_outcome TEXT DEFAULT NULL,
    p_note TEXT DEFAULT NULL,
    p_resolution TEXT DEFAULT NULL,
    p_follow_up_on DATE DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off
AS $$
DECLARE
    v_status TEXT;
    v_note TEXT := NULLIF(btrim(p_note), '');
BEGIN
    IF public.current_app_role() IS DISTINCT FROM 'counselor' THEN
        RAISE EXCEPTION 'Counselor access required' USING ERRCODE = '42501';
    END IF;

    SELECT al.status INTO v_status
    FROM public.counselor_safety_alerts AS al
    JOIN public.counselor_assignments AS a
      ON a.student_id = al.student_id
     AND a.counselor_id = auth.uid()
     AND a.revoked_at IS NULL
    WHERE al.id = p_alert_id
      AND al.alert_category = 'suicide_keyword'
      AND al.last_occurred_at >= a.assigned_at
    FOR UPDATE OF al;
    IF NOT FOUND OR v_status IN ('resolved', 'acknowledged') THEN
        RETURN false;
    END IF;

    IF p_action = 'seen' THEN
        IF v_status <> 'open' THEN RETURN true; END IF;
        UPDATE public.counselor_safety_alerts SET status = 'seen', updated_at = now() WHERE id = p_alert_id;
        INSERT INTO public.counselor_alert_events(alert_id, actor_id, action) VALUES (p_alert_id, auth.uid(), 'seen');
    ELSIF p_action = 'contact' THEN
        IF p_contact_with IS NULL OR p_outcome IS NULL THEN
            RAISE EXCEPTION 'Say who was contacted and what happened' USING ERRCODE = '22023';
        END IF;
        -- An unanswered call is logged, but the case still waits for contact.
        UPDATE public.counselor_safety_alerts
        SET status = CASE WHEN p_outcome = 'reached' THEN 'contacted' WHEN status = 'open' THEN 'seen' ELSE status END,
            follow_up_on = p_follow_up_on,
            updated_at = now()
        WHERE id = p_alert_id;
        INSERT INTO public.counselor_alert_events(alert_id, actor_id, action, contact_with, outcome, note, follow_up_on)
        VALUES (p_alert_id, auth.uid(), 'contact', p_contact_with, p_outcome, v_note, p_follow_up_on);
    ELSIF p_action = 'note' THEN
        IF v_note IS NULL THEN RAISE EXCEPTION 'Write a note first' USING ERRCODE = '22023'; END IF;
        UPDATE public.counselor_safety_alerts
        SET status = CASE WHEN status = 'open' THEN 'seen' ELSE status END,
            follow_up_on = COALESCE(p_follow_up_on, follow_up_on), updated_at = now()
        WHERE id = p_alert_id;
        INSERT INTO public.counselor_alert_events(alert_id, actor_id, action, note, follow_up_on)
        VALUES (p_alert_id, auth.uid(), 'note', v_note, p_follow_up_on);
    ELSIF p_action = 'resolve' THEN
        IF p_resolution IS NULL OR v_note IS NULL THEN
            RAISE EXCEPTION 'Choose how it ended and write a note' USING ERRCODE = '22023';
        END IF;
        IF p_resolution <> 'false_alarm' AND v_status <> 'contacted' THEN
            RAISE EXCEPTION 'Record a contact before resolving this alert' USING ERRCODE = '22023';
        END IF;
        UPDATE public.counselor_safety_alerts
        SET status = 'resolved', resolution = p_resolution, resolved_at = now(), follow_up_on = NULL, updated_at = now()
        WHERE id = p_alert_id;
        INSERT INTO public.counselor_alert_events(alert_id, actor_id, action, note)
        VALUES (p_alert_id, auth.uid(), 'resolved', v_note);
    ELSE
        RAISE EXCEPTION 'Unknown alert action' USING ERRCODE = '22023';
    END IF;
    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.record_suicide_keyword_alert() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.counselor_list_alert_cases() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.counselor_update_alert_case(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_suicide_keyword_alert() TO authenticated;
GRANT EXECUTE ON FUNCTION public.counselor_list_alert_cases() TO authenticated;
GRANT EXECUTE ON FUNCTION public.counselor_update_alert_case(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, DATE) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
