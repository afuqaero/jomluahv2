BEGIN;

-- Safety alerts contain only a category and timestamps. Chat text and matched terms
-- are deliberately never written to these tables.
CREATE TABLE IF NOT EXISTS public.safety_alert_consents (
    student_id UUID PRIMARY KEY REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
    share_enabled BOOLEAN NOT NULL DEFAULT false,
    consented_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.safety_signal_events (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id UUID NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
    signal_category TEXT NOT NULL CHECK (signal_category IN ('urgent_concern', 'distress_concern')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS safety_signal_events_student_created_idx
    ON public.safety_signal_events(student_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.counselor_safety_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
    alert_category TEXT NOT NULL CHECK (alert_category IN ('urgent_concern', 'recurring_distress')),
    occurrence_count INTEGER NOT NULL DEFAULT 1 CHECK (occurrence_count > 0),
    first_occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged')),
    acknowledged_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS counselor_safety_alerts_one_open_category_idx
    ON public.counselor_safety_alerts(student_id, alert_category) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS counselor_safety_alerts_student_recent_idx
    ON public.counselor_safety_alerts(student_id, last_occurred_at DESC);

ALTER TABLE public.safety_alert_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.safety_signal_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.counselor_safety_alerts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.safety_alert_consents, public.safety_signal_events, public.counselor_safety_alerts FROM PUBLIC, authenticated;
GRANT SELECT ON public.safety_alert_consents TO authenticated;
CREATE POLICY safety_alert_consents_select_self ON public.safety_alert_consents
  FOR SELECT TO authenticated USING (student_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.student_set_safety_alert_consent(p_share_enabled BOOLEAN)
RETURNS TABLE (share_enabled BOOLEAN, consented_at TIMESTAMPTZ, revoked_at TIMESTAMPTZ)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public SET row_security = off
AS $$
BEGIN
    IF public.current_app_role() IS DISTINCT FROM 'user' THEN
        RAISE EXCEPTION 'Only students can manage safety alert sharing' USING ERRCODE = '42501';
    END IF;
    INSERT INTO public.safety_alert_consents AS current_consent(student_id, share_enabled, consented_at, revoked_at, updated_at)
    VALUES (auth.uid(), p_share_enabled, CASE WHEN p_share_enabled THEN now() ELSE NULL END,
            CASE WHEN p_share_enabled THEN NULL ELSE now() END, now())
    ON CONFLICT (student_id) DO UPDATE SET
        share_enabled = EXCLUDED.share_enabled,
        consented_at = CASE WHEN EXCLUDED.share_enabled THEN now() ELSE current_consent.consented_at END,
        revoked_at = CASE WHEN EXCLUDED.share_enabled THEN NULL ELSE now() END,
        updated_at = now();
    RETURN QUERY SELECT c.share_enabled, c.consented_at, c.revoked_at
      FROM public.safety_alert_consents c WHERE c.student_id = auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.record_counselor_safety_signal(p_signal_category TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public SET row_security = off
AS $$
DECLARE
    v_consent_at TIMESTAMPTZ;
    v_count INTEGER;
    v_alert_category TEXT;
BEGIN
    IF public.current_app_role() IS DISTINCT FROM 'user' OR p_signal_category IS NULL
       OR p_signal_category NOT IN ('urgent_concern', 'distress_concern') THEN
        RETURN;
    END IF;
    SELECT c.consented_at INTO v_consent_at FROM public.safety_alert_consents c
      WHERE c.student_id = auth.uid() AND c.share_enabled;
    IF v_consent_at IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.counselor_assignments a
        WHERE a.student_id = auth.uid() AND a.revoked_at IS NULL
    ) THEN RETURN; END IF;

    INSERT INTO public.safety_signal_events(student_id, signal_category)
      VALUES (auth.uid(), p_signal_category);
    DELETE FROM public.safety_signal_events
      WHERE created_at < now() - interval '30 days';

    IF p_signal_category = 'urgent_concern' THEN
        v_alert_category := 'urgent_concern';
        SELECT count(*) INTO v_count FROM public.safety_signal_events
          WHERE student_id = auth.uid() AND signal_category = 'urgent_concern'
            AND created_at >= now() - interval '7 days' AND created_at >= v_consent_at;
    ELSE
        SELECT count(*) INTO v_count FROM public.safety_signal_events
          WHERE student_id = auth.uid() AND signal_category IN ('urgent_concern', 'distress_concern')
            AND created_at >= now() - interval '7 days' AND created_at >= v_consent_at;
        IF v_count < 3 THEN RETURN; END IF;
        v_alert_category := 'recurring_distress';
    END IF;

    INSERT INTO public.counselor_safety_alerts(student_id, alert_category, occurrence_count)
    VALUES (auth.uid(), v_alert_category, v_count)
    ON CONFLICT (student_id, alert_category) WHERE status = 'open'
    DO UPDATE SET occurrence_count = EXCLUDED.occurrence_count,
      last_occurred_at = now(), updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.counselor_list_safety_alerts()
RETURNS TABLE (alert_id UUID, student_id UUID, student_name TEXT, alert_category TEXT,
               occurrence_count INTEGER, first_occurred_at TIMESTAMPTZ,
               last_occurred_at TIMESTAMPTZ, status TEXT)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public SET row_security = off
AS $$
BEGIN
    IF public.current_app_role() IS DISTINCT FROM 'counselor' THEN
        RAISE EXCEPTION 'Counselor access required' USING ERRCODE = '42501';
    END IF;
    RETURN QUERY SELECT al.id, al.student_id, p.full_name::text, al.alert_category,
      al.occurrence_count, al.first_occurred_at, al.last_occurred_at, al.status
    FROM public.counselor_safety_alerts al
    JOIN public.counselor_assignments a ON a.student_id = al.student_id
    JOIN public.safety_alert_consents c ON c.student_id = al.student_id
    JOIN public.profiles p ON p.id = al.student_id
    WHERE a.counselor_id = auth.uid() AND a.revoked_at IS NULL
      AND al.status = 'open' AND c.share_enabled
      AND al.last_occurred_at >= c.consented_at
      AND al.last_occurred_at >= a.assigned_at
    ORDER BY CASE al.alert_category WHEN 'urgent_concern' THEN 0 ELSE 1 END,
      al.last_occurred_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.counselor_acknowledge_safety_alert(p_alert_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public SET row_security = off
AS $$
BEGIN
    IF public.current_app_role() IS DISTINCT FROM 'counselor' THEN
        RAISE EXCEPTION 'Counselor access required' USING ERRCODE = '42501';
    END IF;
    UPDATE public.counselor_safety_alerts al SET status = 'acknowledged', acknowledged_at = now(), updated_at = now()
    WHERE al.id = p_alert_id AND al.status = 'open' AND EXISTS (
      SELECT 1 FROM public.counselor_assignments a WHERE a.student_id = al.student_id
        AND a.counselor_id = auth.uid() AND a.revoked_at IS NULL
    );
    RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.student_set_safety_alert_consent(BOOLEAN) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_counselor_safety_signal(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.counselor_list_safety_alerts() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.counselor_acknowledge_safety_alert(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.student_set_safety_alert_consent(BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_counselor_safety_signal(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.counselor_list_safety_alerts() TO authenticated;
GRANT EXECUTE ON FUNCTION public.counselor_acknowledge_safety_alert(UUID) TO authenticated;

COMMIT;
