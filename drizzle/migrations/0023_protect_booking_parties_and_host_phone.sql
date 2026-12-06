CREATE OR REPLACE FUNCTION public.guard_booking_review_fields() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  NEW.cancelled_at:=NULL; NEW.status:='requested';
  IF NEW.renter_id IS DISTINCT FROM auth.uid() OR NEW.owner_id=NEW.renter_id OR NOT EXISTS(SELECT 1 FROM public.bikes b WHERE b.id=NEW.bike_id AND b.owner_id=NEW.owner_id) THEN RAISE EXCEPTION 'Bookings must identify the actual bike owner and signed-in renter'; END IF;
 ELSE
  IF ROW(NEW.bike_id,NEW.owner_id,NEW.renter_id,NEW.tier,NEW.quantity,NEW.start_at) IS DISTINCT FROM ROW(OLD.bike_id,OLD.owner_id,OLD.renter_id,OLD.tier,OLD.quantity,OLD.start_at) THEN RAISE EXCEPTION 'Booked parties and duration cannot be changed'; END IF;
  IF NEW.cancelled_at IS DISTINCT FROM OLD.cancelled_at AND (current_setting('app.cancellation_review',true) IS DISTINCT FROM 'on' OR NOT public.has_role(auth.uid(),'admin')) THEN RAISE EXCEPTION 'Only admin approval stops the cancellation clock'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION public.require_host_phone() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.contact_phones WHERE user_id=NEW.owner_id AND length(trim(phone))>=7) THEN RAISE EXCEPTION 'Save your phone number before listing a bike'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER bikes_require_phone BEFORE INSERT ON public.bikes FOR EACH ROW EXECUTE FUNCTION public.require_host_phone();