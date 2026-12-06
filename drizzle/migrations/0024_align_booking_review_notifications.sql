CREATE OR REPLACE FUNCTION public.notify_booking_status_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
 IF NEW.status='confirmed' AND coalesce(current_setting('app.payment_review',true),'off')<>'on' THEN
  INSERT INTO public.notifications(user_id,title,body,bike_id) VALUES(NEW.renter_id,'Booking accepted','The owner accepted your request. Payment still requires admin verification before key handover.',NEW.bike_id);
 ELSIF NEW.status='declined' THEN
  INSERT INTO public.notifications(user_id,title,body,bike_id) VALUES(NEW.renter_id,'Booking declined','The owner declined your booking request.',NEW.bike_id);
 ELSIF NEW.status='active' THEN
  INSERT INTO public.notifications(user_id,title,body,bike_id) VALUES(NEW.renter_id,'Ride started','The owner handed over the keys. Your booked timer has started.',NEW.bike_id);
 ELSIF NEW.status='returned' THEN
  INSERT INTO public.notifications(user_id,title,body,bike_id) VALUES(NEW.owner_id,'Ride ended — inspect your bike','The renter ended the ride. Inspect the bike and confirm receipt.',NEW.bike_id);
 ELSIF NEW.status='completed' THEN
  INSERT INTO public.notifications(user_id,title,body,bike_id) VALUES(NEW.renter_id,'Bike received','The owner inspected and received the bike. Your ride is complete.',NEW.bike_id);
 ELSIF NEW.status='not_received' THEN
  INSERT INTO public.notifications(user_id,title,body,bike_id) VALUES(NEW.renter_id,'Bike not received','The owner reported: ' || NEW.return_note,NEW.bike_id);
 END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION public.guard_terminal_booking_payment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.payment_status IS DISTINCT FROM OLD.payment_status AND NEW.payment_status='verified' AND OLD.status NOT IN ('requested','confirmed') THEN RAISE EXCEPTION 'This booking is no longer payable'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER a_booking_terminal_payment BEFORE UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.guard_terminal_booking_payment();