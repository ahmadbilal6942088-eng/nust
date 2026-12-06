CREATE OR REPLACE FUNCTION public.guard_admin_booking()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.has_role(NEW.renter_id, 'admin') THEN
    RAISE EXCEPTION 'Platform owners cannot book bikes';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS bookings_no_admin_renter ON public.bookings;
CREATE TRIGGER bookings_no_admin_renter
  BEFORE INSERT ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.guard_admin_booking();