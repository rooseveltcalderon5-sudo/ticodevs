CREATE OR REPLACE FUNCTION public.validate_return_application()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_left timestamptz;
BEGIN
 PERFORM 1 FROM public.participants WHERE id=NEW.participant_id FOR UPDATE;
 SELECT max(left_at) INTO v_left FROM public.memberships WHERE participant_id=NEW.participant_id;
 IF v_left IS NOT NULL THEN
  IF now() < v_left + interval '720 hours' THEN RAISE EXCEPTION 'return_wait'; END IF;
  IF nullif(btrim(NEW.return_reason),'') IS NULL THEN RAISE EXCEPTION 'return_reason_required'; END IF;
 END IF;
 IF char_length(coalesce(NEW.return_reason,''))>1500 THEN RAISE EXCEPTION 'invalid_return_reason'; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.validate_return_membership()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_left timestamptz; v_reason text; v_created timestamptz;
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW.joined_at IS NOT DISTINCT FROM OLD.joined_at THEN RETURN NEW; END IF;
 END IF;
 PERFORM 1 FROM public.participants WHERE id=NEW.participant_id FOR UPDATE;
 SELECT max(left_at) INTO v_left FROM public.memberships WHERE participant_id=NEW.participant_id;
 IF v_left IS NOT NULL THEN
  SELECT return_reason,created_at INTO v_reason,v_created FROM public.applications WHERE id=NEW.application_id;
  IF now() < v_left + interval '720 hours' OR v_created < v_left + interval '720 hours' THEN RAISE EXCEPTION 'return_wait'; END IF;
  IF nullif(btrim(v_reason),'') IS NULL THEN RAISE EXCEPTION 'return_reason_required'; END IF;
 END IF;
 RETURN NEW;
END $$;