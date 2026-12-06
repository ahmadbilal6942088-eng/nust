ALTER TABLE public.bookings ADD COLUMN end_at timestamptz;

CREATE OR REPLACE FUNCTION public.compute_booking_end()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.tier = 'hourly' THEN
    NEW.end_at := NEW.start_at + (NEW.quantity || ' hours')::interval;
  ELSE
    -- daily and weekend tiers run on 24-hour units
    NEW.end_at := NEW.start_at + (NEW.quantity || ' days')::interval;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER bookings_compute_end
BEFORE INSERT OR UPDATE OF tier, quantity, start_at ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.compute_booking_end();

UPDATE public.bookings
SET end_at = start_at + (quantity || (CASE WHEN tier = 'hourly' THEN ' hours' ELSE ' days' END))::interval
WHERE end_at IS NULL;