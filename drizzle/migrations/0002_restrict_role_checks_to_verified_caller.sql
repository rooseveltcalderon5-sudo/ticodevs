CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT _user_id = (SELECT auth.uid()) AND EXISTS (
  SELECT 1 FROM public.user_roles r
  JOIN auth.users u ON u.id = r.user_id
  JOIN public.authorized_admins a ON a.email = lower(u.email)
  WHERE r.user_id = _user_id AND r.role = _role AND u.email_confirmed_at IS NOT NULL
 );
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;