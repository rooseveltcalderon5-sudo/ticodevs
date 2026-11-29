ALTER TABLE public.applications ADD COLUMN return_reason text;
CREATE OR REPLACE FUNCTION public.validate_return_application()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_left timestamptz;
BEGIN
 PERFORM 1 FROM public.participants WHERE id=NEW.participant_id FOR UPDATE;
 SELECT max(left_at) INTO v_left FROM public.memberships WHERE participant_id=NEW.participant_id;
 IF v_left IS NOT NULL THEN
  IF now() < v_left + interval '1 month' THEN RAISE EXCEPTION 'return_wait'; END IF;
  IF nullif(btrim(NEW.return_reason),'') IS NULL THEN RAISE EXCEPTION 'return_reason_required'; END IF;
 END IF;
 IF char_length(coalesce(NEW.return_reason,''))>1500 THEN RAISE EXCEPTION 'invalid_return_reason'; END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.validate_return_application() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER validate_application_return BEFORE INSERT ON public.applications FOR EACH ROW EXECUTE FUNCTION public.validate_return_application();

CREATE OR REPLACE FUNCTION public.validate_return_membership()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_left timestamptz; v_reason text; v_created timestamptz;
BEGIN
 IF TG_OP='UPDATE' AND NEW.joined_at IS NOT DISTINCT FROM OLD.joined_at THEN RETURN NEW; END IF;
 PERFORM 1 FROM public.participants WHERE id=NEW.participant_id FOR UPDATE;
 SELECT max(left_at) INTO v_left FROM public.memberships WHERE participant_id=NEW.participant_id;
 IF v_left IS NOT NULL THEN
  SELECT return_reason,created_at INTO v_reason,v_created FROM public.applications WHERE id=NEW.application_id;
  IF now() < v_left + interval '1 month' OR v_created < v_left + interval '1 month' THEN RAISE EXCEPTION 'return_wait'; END IF;
  IF nullif(btrim(v_reason),'') IS NULL THEN RAISE EXCEPTION 'return_reason_required'; END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.validate_return_membership() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER validate_membership_return BEFORE INSERT OR UPDATE OF joined_at ON public.memberships FOR EACH ROW EXECUTE FUNCTION public.validate_return_membership();

CREATE OR REPLACE FUNCTION public.submit_application_v2(_full_name text,_age int,_phone text,_experience text,_comments text,_project_ids uuid[],_return_reason text DEFAULT '')
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_name text:=btrim(coalesce(_full_name,'')); v_phone text; v_exp text:=btrim(coalesce(_experience,'')); v_pid uuid; v_app uuid; v_count int;
BEGIN
 IF char_length(v_name)<3 OR char_length(v_name)>100 THEN RAISE EXCEPTION 'invalid_name'; END IF;
 IF _age IS NULL OR _age<10 OR _age>99 THEN RAISE EXCEPTION 'invalid_age'; END IF;
 IF _phone IS NULL OR _phone !~ '^\+?[0-9 -]{8,20}$' THEN RAISE EXCEPTION 'invalid_phone'; END IF;
 v_phone:=regexp_replace(_phone,'[^0-9]','','g');
 IF char_length(v_phone)<8 OR char_length(v_phone)>15 THEN RAISE EXCEPTION 'invalid_phone'; END IF;
 IF char_length(v_exp)<2 OR char_length(v_exp)>1500 THEN RAISE EXCEPTION 'invalid_experience'; END IF;
 IF char_length(coalesce(_comments,''))>1500 THEN RAISE EXCEPTION 'invalid_comments'; END IF;
 IF char_length(coalesce(_return_reason,''))>1500 THEN RAISE EXCEPTION 'invalid_return_reason'; END IF;
 IF _project_ids IS NULL OR cardinality(_project_ids)=0 OR cardinality(_project_ids)>50 THEN RAISE EXCEPTION 'no_projects'; END IF;
 SELECT count(*) INTO v_count FROM public.projects WHERE id=ANY(_project_ids) AND is_open;
 IF v_count<>(SELECT count(DISTINCT x) FROM unnest(_project_ids) x) OR array_position(_project_ids,NULL) IS NOT NULL THEN RAISE EXCEPTION 'invalid_projects'; END IF;
 INSERT INTO public.participants(phone,full_name) VALUES(v_phone,v_name) ON CONFLICT(phone) DO UPDATE SET full_name=EXCLUDED.full_name RETURNING id INTO v_pid;
 PERFORM 1 FROM public.participants WHERE id=v_pid FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.applications WHERE participant_id=v_pid AND created_at>now()-interval '2 minutes') THEN RAISE EXCEPTION 'duplicate_submission'; END IF;
 INSERT INTO public.applications(participant_id,full_name,age,phone,experience,comments,return_reason)
 VALUES(v_pid,v_name,_age,v_phone,v_exp,nullif(btrim(_comments),''),nullif(btrim(_return_reason),'')) RETURNING id INTO v_app;
 INSERT INTO public.application_projects(application_id,project_id) SELECT v_app,x FROM (SELECT DISTINCT unnest(_project_ids) x) s;
 INSERT INTO public.application_events(application_id,action) VALUES(v_app,'recibida');
 RETURN v_app;
END $$;
REVOKE EXECUTE ON FUNCTION public.submit_application(text,int,text,text,text,uuid[]) FROM PUBLIC,anon,authenticated;
REVOKE EXECUTE ON FUNCTION public.submit_application_v2(text,int,text,text,text,uuid[],text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_application_v2(text,int,text,text,text,uuid[],text) TO anon,authenticated;

CREATE OR REPLACE FUNCTION public.remove_membership(_membership_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_uid uuid:=auth.uid(); v_m public.memberships%ROWTYPE;
BEGIN
 IF v_uid IS NULL OR NOT public.has_role(v_uid,'admin') THEN RAISE EXCEPTION 'not_authorized'; END IF;
 SELECT * INTO v_m FROM public.memberships WHERE id=_membership_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
 PERFORM 1 FROM public.participants WHERE id=v_m.participant_id FOR UPDATE;
 SELECT * INTO v_m FROM public.memberships WHERE id=_membership_id FOR UPDATE;
 IF v_m.left_at IS NOT NULL THEN RAISE EXCEPTION 'already_removed'; END IF;
 UPDATE public.memberships SET left_at=now(),removed_by=v_uid WHERE id=_membership_id;
 INSERT INTO public.application_events(application_id,project_id,action,actor_id) VALUES(v_m.application_id,v_m.project_id,'expulsado',v_uid);
END $$;