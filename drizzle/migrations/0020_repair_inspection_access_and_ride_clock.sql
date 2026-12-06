GRANT SELECT, INSERT, UPDATE ON public.booking_inspections TO authenticated;
GRANT ALL ON public.booking_inspections TO service_role;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS ride_started_at timestamptz;
COMMENT ON COLUMN public.bookings.ride_started_at IS 'Actual key handover time, set by database on transition to active; scheduled start_at remains unchanged.';
CREATE OR REPLACE FUNCTION public.record_ride_clock() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP = 'INSERT' THEN NEW.ride_started_at := NULL;
 ELSE
  NEW.ride_started_at := OLD.ride_started_at;
  IF NEW.status = 'active' AND OLD.status IS DISTINCT FROM 'active' THEN
   IF auth.uid() IS DISTINCT FROM OLD.owner_id THEN RAISE EXCEPTION 'Only the bike owner can hand over the keys'; END IF;
   IF NEW.payment_status <> 'verified' THEN RAISE EXCEPTION 'Verify payment before handing over the keys'; END IF;
   NEW.ride_started_at := now();
  END IF;
 END IF;
 IF NEW.ride_started_at IS NOT NULL THEN
  NEW.end_at := NEW.ride_started_at + CASE WHEN NEW.tier='hourly' THEN NEW.quantity * interval '1 hour' ELSE NEW.quantity * interval '24 hours' END;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER z_bookings_ride_clock BEFORE INSERT OR UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.record_ride_clock();
CREATE OR REPLACE FUNCTION public.guard_booking_inspections() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE inspection_status text;
BEGIN
 IF NEW.status IS DISTINCT FROM OLD.status THEN
  IF NEW.status='active' THEN
   SELECT status INTO inspection_status FROM public.booking_inspections WHERE booking_id=OLD.id AND kind='pickup' ORDER BY created_at DESC,id DESC LIMIT 1;
   IF inspection_status IS DISTINCT FROM 'approved' THEN RAISE EXCEPTION 'Approve the renter''s 360° pickup video before handing over the keys'; END IF;
  ELSIF NEW.status IN ('returned','completed') THEN
   SELECT status INTO inspection_status FROM public.booking_inspections WHERE booking_id=OLD.id AND kind='return' ORDER BY created_at DESC,id DESC LIMIT 1;
   IF NEW.status='returned' AND (inspection_status IS NULL OR inspection_status='rejected') THEN RAISE EXCEPTION 'Share a 360° return video before ending the ride'; END IF;
   IF NEW.status='completed' AND inspection_status IS DISTINCT FROM 'approved' THEN RAISE EXCEPTION 'Approve the 360° return video before marking the bike received'; END IF;
  END IF;
 END IF;
 RETURN NEW;
END $$;