
ALTER TABLE public.memberships ADD COLUMN left_at timestamptz, ADD COLUMN removed_by uuid;
ALTER TABLE public.memberships DROP CONSTRAINT memberships_participant_id_project_id_key;
CREATE UNIQUE INDEX memberships_active_unique ON public.memberships (participant_id, project_id) WHERE left_at IS NULL;

CREATE OR REPLACE FUNCTION public.decide_application_project(_application_project_id uuid, _decision public.request_status)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_ap public.application_projects%ROWTYPE;
  v_app public.applications%ROWTYPE;
  v_last timestamptz;
  v_total int; v_acc int; v_rej int;
BEGIN
  IF v_uid IS NULL OR NOT public.has_role(v_uid, 'admin') THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF _decision NOT IN ('aceptada','rechazada') THEN RAISE EXCEPTION 'invalid_decision'; END IF;
  SELECT * INTO v_ap FROM public.application_projects WHERE id = _application_project_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  SELECT * INTO v_app FROM public.applications WHERE id = v_ap.application_id;
  PERFORM 1 FROM public.participants WHERE id = v_app.participant_id FOR UPDATE;
  SELECT * INTO v_ap FROM public.application_projects WHERE id = _application_project_id FOR UPDATE;
  IF v_ap.status <> 'pendiente' THEN RAISE EXCEPTION 'already_decided'; END IF;

  IF _decision = 'aceptada' THEN
    IF EXISTS (SELECT 1 FROM public.memberships WHERE participant_id = v_app.participant_id AND project_id = v_ap.project_id AND left_at IS NULL) THEN
      RAISE EXCEPTION 'already_member';
    END IF;
    SELECT max(joined_at) INTO v_last FROM public.memberships WHERE participant_id = v_app.participant_id;
    IF v_last IS NOT NULL AND now() < v_last + interval '15 days' THEN
      RAISE EXCEPTION 'permanence_rule:%', to_char((v_last + interval '15 days') AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
    END IF;
    INSERT INTO public.memberships (participant_id, project_id, application_id, accepted_by)
    VALUES (v_app.participant_id, v_ap.project_id, v_app.id, v_uid);
  END IF;

  UPDATE public.application_projects SET status = _decision, decided_at = now(), decided_by = v_uid WHERE id = _application_project_id;
  INSERT INTO public.application_events (application_id, project_id, action, actor_id) VALUES (v_app.id, v_ap.project_id, _decision::text, v_uid);

  SELECT count(*), count(*) FILTER (WHERE status='aceptada'), count(*) FILTER (WHERE status='rechazada')
    INTO v_total, v_acc, v_rej FROM public.application_projects WHERE application_id = v_app.id;
  UPDATE public.applications SET
    status = CASE WHEN v_acc + v_rej < v_total THEN 'pendiente'::public.request_status
                  WHEN v_acc > 0 THEN 'aceptada'::public.request_status
                  ELSE 'rechazada'::public.request_status END,
    decided_at = CASE WHEN v_acc + v_rej = v_total THEN now() ELSE NULL END
  WHERE id = v_app.id;
END $$;

CREATE OR REPLACE FUNCTION public.remove_membership(_membership_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid(); v_m public.memberships%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT public.has_role(v_uid, 'admin') THEN RAISE EXCEPTION 'not_authorized'; END IF;
  SELECT * INTO v_m FROM public.memberships WHERE id = _membership_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF v_m.left_at IS NOT NULL THEN RAISE EXCEPTION 'already_removed'; END IF;
  UPDATE public.memberships SET left_at = now(), removed_by = v_uid WHERE id = _membership_id;
  INSERT INTO public.application_events (application_id, project_id, action, actor_id)
  VALUES (v_m.application_id, v_m.project_id, 'expulsado', v_uid);
END $$;
REVOKE EXECUTE ON FUNCTION public.remove_membership(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.remove_membership(uuid) TO authenticated;
