CREATE OR REPLACE FUNCTION public.verify_booking_payment(p_booking_id uuid, p_approve boolean, p_note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b public.bookings;
BEGIN
  SELECT * INTO b FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Booking not found'; END IF;
  IF NOT (public.has_role(auth.uid(), 'admin') OR auth.uid() = b.owner_id) THEN RAISE EXCEPTION 'Only the bike owner or platform owner can verify payments'; END IF;
  IF b.payment_status <> 'submitted' THEN RAISE EXCEPTION 'No payment waiting for review'; END IF;
  IF NOT p_approve AND length(trim(coalesce(p_note,''))) = 0 THEN RAISE EXCEPTION 'Add a note for the renter'; END IF;
  PERFORM set_config('app.payment_review', 'on', true);
  IF p_approve THEN
    UPDATE public.bookings SET payment_status = 'verified', payment_verified_at = now(), payment_note = coalesce(p_note,''),
      status = CASE WHEN status = 'requested' THEN 'confirmed' ELSE status END
    WHERE id = p_booking_id;
    INSERT INTO public.notifications (user_id, title, body, bike_id) VALUES
      (b.renter_id, 'Payment verified', 'Your payment of PKR ' || b.total || ' was received. Your booking is confirmed.', b.bike_id),
      (b.owner_id, 'Booking paid', 'A renter''s payment was verified and the booking is confirmed.', b.bike_id);
  ELSE
    UPDATE public.bookings SET payment_status = 'rejected', payment_note = p_note WHERE id = p_booking_id;
    INSERT INTO public.notifications (user_id, title, body, bike_id) VALUES (b.renter_id, 'Payment not found', p_note, b.bike_id);
  END IF;
  PERFORM set_config('app.payment_review', 'off', true);
END $$;
CREATE OR REPLACE FUNCTION public.notify_owner_payment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.payment_status = 'submitted' AND OLD.payment_status IS DISTINCT FROM 'submitted' THEN
    INSERT INTO public.notifications (user_id, title, body, bike_id) VALUES (NEW.owner_id, 'Payment to verify', 'The renter sent PKR ' || NEW.total || ' (ref ' || NEW.payment_reference || '). Open Trips to verify it.', NEW.bike_id);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER bookings_notify_owner_payment AFTER UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.notify_owner_payment();
UPDATE public.platform_settings SET payment_account_title = 'Campus Ride Account', payment_bank = 'NayaPay', payment_account_number = '03269351401', payment_wallet = '' WHERE id = 1;