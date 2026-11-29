ALTER TABLE public.memberships ALTER COLUMN joined_at DROP NOT NULL;
ALTER TABLE public.memberships ALTER COLUMN joined_at DROP DEFAULT;

CREATE OR REPLACE FUNCTION public.decide_application_project(_application_project_id uuid, _decision public.request_status)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
 v_uid uuid := auth.uid(); v_ap public.application_projects%ROWTYPE;
 v_app public.applications%ROWTYPE; v_last timestamptz;
 v_total int; v_acc int; v_rej int;
BEGIN
 IF v_uid IS NULL OR NOT public.has_role(v_uid, 'admin') THEN RAISE EXCEPTION 'not_authorized'; END IF;
 IF _decision IS NULL OR _decision NOT IN ('aceptada','rechazada') THEN RAISE EXCEPTION 'invalid_decision'; END IF;
 SELECT * INTO v_ap FROM public.application_projects WHERE id = _application_project_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
 SELECT * INTO v_app FROM public.applications WHERE id = v_ap.application_id;
 PERFORM 1 FROM public.participants WHERE id = v_app.participant_id FOR UPDATE;
 SELECT * INTO v_ap FROM public.application_projects WHERE id = _application_project_id FOR UPDATE;
 IF v_ap.status <> 'pendiente' THEN RAISE EXCEPTION 'already_decided'; END IF;
 IF _decision = 'aceptada' THEN
  IF EXISTS (SELECT 1 FROM public.memberships WHERE participant_id = v_app.participant_id AND project_id = v_ap.project_id AND left_at IS NULL) THEN RAISE EXCEPTION 'already_member'; END IF;
  IF EXISTS (SELECT 1 FROM public.memberships WHERE participant_id = v_app.participant_id AND joined_at IS NULL AND left_at IS NULL) THEN RAISE EXCEPTION 'pending_entry'; END IF;
  SELECT max(joined_at) INTO v_last FROM public.memberships WHERE participant_id = v_app.participant_id;
  IF v_last IS NOT NULL AND now() < v_last + interval '15 days' THEN
   RAISE EXCEPTION 'permanence_rule:%', to_char((v_last + interval '15 days') AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
  END IF;
  INSERT INTO public.memberships(participant_id, project_id, application_id, accepted_by, joined_at)
  VALUES(v_app.participant_id, v_ap.project_id, v_app.id, v_uid, NULL);
 END IF;
 UPDATE public.application_projects SET status=_decision, decided_at=now(), decided_by=v_uid WHERE id=_application_project_id;
 INSERT INTO public.application_events(application_id,project_id,action,actor_id) VALUES(v_app.id,v_ap.project_id,_decision::text,v_uid);
 SELECT count(*), count(*) FILTER (WHERE status='aceptada'), count(*) FILTER (WHERE status='rechazada')
 INTO v_total,v_acc,v_rej FROM public.application_projects WHERE application_id=v_app.id;
 UPDATE public.applications SET status=CASE WHEN v_acc+v_rej<v_total THEN 'pendiente'::public.request_status WHEN v_acc>0 THEN 'aceptada'::public.request_status ELSE 'rechazada'::public.request_status END,
 decided_at=CASE WHEN v_acc+v_rej=v_total THEN now() ELSE NULL END WHERE id=v_app.id;
END $$;

CREATE OR REPLACE FUNCTION public.confirm_membership_entry(_membership_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_uid uuid := auth.uid(); v_m public.memberships%ROWTYPE; v_last timestamptz;
BEGIN
 IF v_uid IS NULL OR NOT public.has_role(v_uid,'admin') THEN RAISE EXCEPTION 'not_authorized'; END IF;
 SELECT * INTO v_m FROM public.memberships WHERE id=_membership_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
 PERFORM 1 FROM public.participants WHERE id=v_m.participant_id FOR UPDATE;
 SELECT * INTO v_m FROM public.memberships WHERE id=_membership_id FOR UPDATE;
 IF v_m.left_at IS NOT NULL THEN RAISE EXCEPTION 'already_removed'; END IF;
 IF v_m.joined_at IS NOT NULL THEN RAISE EXCEPTION 'already_joined'; END IF;
 SELECT max(joined_at) INTO v_last FROM public.memberships WHERE participant_id=v_m.participant_id;
 IF v_last IS NOT NULL AND now() < v_last + interval '15 days' THEN
  RAISE EXCEPTION 'permanence_rule:%', to_char((v_last + interval '15 days') AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
 END IF;
 UPDATE public.memberships SET joined_at=now() WHERE id=_membership_id;
 INSERT INTO public.application_events(application_id,project_id,action,actor_id) VALUES(v_m.application_id,v_m.project_id,'ingreso_confirmado',v_uid);
END $$;
REVOKE EXECUTE ON FUNCTION public.confirm_membership_entry(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_membership_entry(uuid) TO authenticated;
