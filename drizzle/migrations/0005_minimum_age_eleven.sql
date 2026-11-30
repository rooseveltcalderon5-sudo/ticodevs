CREATE OR REPLACE FUNCTION public.validate_application_minimum_age()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.age IS NULL OR NEW.age<11 THEN RAISE EXCEPTION 'invalid_age'; END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.validate_application_minimum_age() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER validate_application_age BEFORE INSERT OR UPDATE OF age ON public.applications FOR EACH ROW EXECUTE FUNCTION public.validate_application_minimum_age();