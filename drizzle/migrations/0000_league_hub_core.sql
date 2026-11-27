
CREATE TYPE public.app_role AS ENUM ('admin');
CREATE TYPE public.request_status AS ENUM ('pendiente','aceptada','rechazada');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own roles" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

CREATE TABLE public.authorized_admins (
  email text PRIMARY KEY CHECK (email = lower(email)),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.authorized_admins TO service_role;
ALTER TABLE public.authorized_admins ENABLE ROW LEVEL SECURITY;
INSERT INTO public.authorized_admins (email) VALUES ('calderonroosevelt50@gmail.com');

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.sync_admin_role()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.authorized_admins WHERE email = lower(NEW.email)) THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin')
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.sync_admin_role() FROM public, anon, authenticated;
CREATE TRIGGER on_auth_user_admin_sync
  AFTER INSERT OR UPDATE OF email_confirmed_at, email ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.sync_admin_role();

CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  is_open boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.projects TO anon, authenticated;
GRANT ALL ON public.projects TO service_role;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads projects" ON public.projects FOR SELECT TO anon, authenticated USING (true);
INSERT INTO public.projects (slug, name, description, sort_order) VALUES
  ('promerica-league', 'The Definitive Promerica League Minecraft', 'Liga de fútbol y roleplay dentro de Minecraft.', 1);

CREATE TABLE public.participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone text NOT NULL UNIQUE,
  full_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.participants TO authenticated;
GRANT ALL ON public.participants TO service_role;
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read participants" ON public.participants FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  age int NOT NULL CHECK (age BETWEEN 10 AND 99),
  phone text NOT NULL,
  experience text NOT NULL,
  comments text,
  status public.request_status NOT NULL DEFAULT 'pendiente',
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz
);
CREATE INDEX applications_participant_idx ON public.applications (participant_id);
CREATE INDEX applications_created_idx ON public.applications (created_at DESC);
GRANT SELECT ON public.applications TO authenticated;
GRANT ALL ON public.applications TO service_role;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read applications" ON public.applications FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.application_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE RESTRICT,
  status public.request_status NOT NULL DEFAULT 'pendiente',
  decided_at timestamptz,
  decided_by uuid,
  UNIQUE (application_id, project_id)
);
CREATE INDEX application_projects_project_idx ON public.application_projects (project_id);
GRANT SELECT ON public.application_projects TO authenticated;
GRANT ALL ON public.application_projects TO service_role;
ALTER TABLE public.application_projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read application projects" ON public.application_projects FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE RESTRICT,
  application_id uuid NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  joined_at timestamptz NOT NULL DEFAULT now(),
  accepted_by uuid,
  UNIQUE (participant_id, project_id)
);
CREATE INDEX memberships_project_idx ON public.memberships (project_id);
CREATE INDEX memberships_application_idx ON public.memberships (application_id);
CREATE INDEX memberships_participant_joined_idx ON public.memberships (participant_id, joined_at DESC);
GRANT SELECT ON public.memberships TO authenticated;
GRANT ALL ON public.memberships TO service_role;
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read memberships" ON public.memberships FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.application_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  action text NOT NULL,
  actor_id uuid,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX application_events_app_idx ON public.application_events (application_id, created_at DESC);
CREATE INDEX application_events_project_idx ON public.application_events (project_id);
GRANT SELECT ON public.application_events TO authenticated;
GRANT ALL ON public.application_events TO service_role;
ALTER TABLE public.application_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read events" ON public.application_events FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

-- Public submission (validated server-side)
CREATE OR REPLACE FUNCTION public.submit_application(
  _full_name text, _age int, _phone text, _experience text, _comments text, _project_ids uuid[]
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_name text := btrim(coalesce(_full_name,''));
  v_phone text := regexp_replace(coalesce(_phone,''), '[^0-9]', '', 'g');
  v_exp text := btrim(coalesce(_experience,''));
  v_comments text := nullif(btrim(coalesce(_comments,'')), '');
  v_pid uuid; v_app uuid; v_count int;
BEGIN
  IF char_length(v_name) < 3 OR char_length(v_name) > 100 THEN RAISE EXCEPTION 'invalid_name'; END IF;
  IF _age IS NULL OR _age < 10 OR _age > 99 THEN RAISE EXCEPTION 'invalid_age'; END IF;
  IF char_length(v_phone) < 8 OR char_length(v_phone) > 15 THEN RAISE EXCEPTION 'invalid_phone'; END IF;
  IF char_length(v_exp) < 2 OR char_length(v_exp) > 1500 THEN RAISE EXCEPTION 'invalid_experience'; END IF;
  IF v_comments IS NOT NULL AND char_length(v_comments) > 1500 THEN RAISE EXCEPTION 'invalid_comments'; END IF;
  IF _project_ids IS NULL OR cardinality(_project_ids) = 0 THEN RAISE EXCEPTION 'no_projects'; END IF;
  SELECT count(*) INTO v_count FROM public.projects WHERE id = ANY(_project_ids) AND is_open;
  IF v_count <> (SELECT count(DISTINCT x) FROM unnest(_project_ids) x) THEN RAISE EXCEPTION 'invalid_projects'; END IF;

  INSERT INTO public.participants (phone, full_name) VALUES (v_phone, v_name)
  ON CONFLICT (phone) DO UPDATE SET full_name = EXCLUDED.full_name
  RETURNING id INTO v_pid;

  PERFORM 1 FROM public.participants WHERE id = v_pid FOR UPDATE;
  IF EXISTS (SELECT 1 FROM public.applications WHERE participant_id = v_pid AND created_at > now() - interval '2 minutes') THEN
    RAISE EXCEPTION 'duplicate_submission';
  END IF;

  INSERT INTO public.applications (participant_id, full_name, age, phone, experience, comments)
  VALUES (v_pid, v_name, _age, v_phone, v_exp, v_comments) RETURNING id INTO v_app;
  INSERT INTO public.application_projects (application_id, project_id)
  SELECT v_app, x FROM (SELECT DISTINCT unnest(_project_ids) x) s;
  INSERT INTO public.application_events (application_id, action) VALUES (v_app, 'recibida');
  RETURN v_app;
END $$;
REVOKE EXECUTE ON FUNCTION public.submit_application(text,int,text,text,text,uuid[]) FROM public;
GRANT EXECUTE ON FUNCTION public.submit_application(text,int,text,text,text,uuid[]) TO anon, authenticated;

-- Admin decision with 15-day permanence rule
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
  -- serialize all decisions for the same participant
  PERFORM 1 FROM public.participants WHERE id = v_app.participant_id FOR UPDATE;
  SELECT * INTO v_ap FROM public.application_projects WHERE id = _application_project_id FOR UPDATE;
  IF v_ap.status <> 'pendiente' THEN RAISE EXCEPTION 'already_decided'; END IF;

  IF _decision = 'aceptada' THEN
    IF EXISTS (SELECT 1 FROM public.memberships WHERE participant_id = v_app.participant_id AND project_id = v_ap.project_id) THEN
      RAISE EXCEPTION 'already_member';
    END IF;
    SELECT max(joined_at) INTO v_last FROM public.memberships
      WHERE participant_id = v_app.participant_id AND application_id <> v_app.id;
    IF v_last IS NOT NULL AND now() < v_last + interval '15 days' THEN
      RAISE EXCEPTION 'permanence_rule:%', to_char((v_last + interval '15 days') AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
    END IF;
    INSERT INTO public.memberships (participant_id, project_id, application_id, accepted_by)
    VALUES (v_app.participant_id, v_ap.project_id, v_app.id, v_uid);
  END IF;

  UPDATE public.application_projects SET status = _decision, decided_at = now(), decided_by = v_uid
  WHERE id = _application_project_id;
  INSERT INTO public.application_events (application_id, project_id, action, actor_id)
  VALUES (v_app.id, v_ap.project_id, _decision::text, v_uid);

  SELECT count(*), count(*) FILTER (WHERE status='aceptada'), count(*) FILTER (WHERE status='rechazada')
    INTO v_total, v_acc, v_rej FROM public.application_projects WHERE application_id = v_app.id;
  UPDATE public.applications SET
    status = CASE WHEN v_acc + v_rej < v_total THEN 'pendiente'::public.request_status
                  WHEN v_acc > 0 THEN 'aceptada'::public.request_status
                  ELSE 'rechazada'::public.request_status END,
    decided_at = CASE WHEN v_acc + v_rej = v_total THEN now() ELSE NULL END
  WHERE id = v_app.id;
END $$;
REVOKE EXECUTE ON FUNCTION public.decide_application_project(uuid, public.request_status) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.decide_application_project(uuid, public.request_status) TO authenticated;
