ALTER TABLE public.platform_settings
  ADD COLUMN IF NOT EXISTS payment_account_title text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS payment_bank text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS payment_account_number text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS payment_wallet text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS payment_instructions text NOT NULL DEFAULT '';

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'unpaid',
  ADD COLUMN IF NOT EXISTS payment_reference text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS payment_note text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS payment_submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_verified_at timestamptz;
ALTER TABLE public.bookings ADD CONSTRAINT bookings_payment_status_chk CHECK (payment_status IN ('unpaid','submitted','verified','rejected'));

CREATE OR REPLACE FUNCTION public.guard_booking_payment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF current_setting('app.payment_review', true) = 'on' THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.payment_status := 'unpaid'; NEW.payment_reference := ''; NEW.payment_note := '';
    NEW.payment_submitted_at := NULL; NEW.payment_verified_at := NULL;
    RETURN NEW;
  END IF;
  IF NEW.payment_verified_at IS DISTINCT FROM OLD.payment_verified_at OR NEW.payment_note IS DISTINCT FROM OLD.payment_note THEN
    RAISE EXCEPTION 'Only the platform owner can verify payments';
  END IF;
  IF NEW.payment_status IS DISTINCT FROM OLD.payment_status OR NEW.payment_reference IS DISTINCT FROM OLD.payment_reference THEN
    IF auth.uid() IS DISTINCT FROM OLD.renter_id THEN RAISE EXCEPTION 'Only the renter can submit payment'; END IF;
    IF NEW.payment_status <> 'submitted' OR OLD.payment_status NOT IN ('unpaid','rejected') THEN RAISE EXCEPTION 'Payment already submitted'; END IF;
    IF OLD.status NOT IN ('requested','confirmed') THEN RAISE EXCEPTION 'Booking is not payable'; END IF;
    IF length(trim(NEW.payment_reference)) < 4 THEN RAISE EXCEPTION 'Enter the transaction ID'; END IF;
    NEW.payment_submitted_at := now();
    INSERT INTO public.notifications (user_id, title, body, bike_id)
    SELECT ur.user_id, 'Payment to verify', 'A renter sent PKR ' || OLD.total || ' (ref ' || NEW.payment_reference || '). Check your account and verify it.', OLD.bike_id
    FROM public.user_roles ur WHERE ur.role = 'admin';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER bookings_payment_guard BEFORE INSERT OR UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.guard_booking_payment();

CREATE OR REPLACE FUNCTION public.verify_booking_payment(p_booking_id uuid, p_approve boolean, p_note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b public.bookings;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Only the platform owner can verify payments'; END IF;
  SELECT * INTO b FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Booking not found'; END IF;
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
    INSERT INTO public.notifications (user_id, title, body, bike_id) VALUES
      (b.renter_id, 'Payment not found', p_note, b.bike_id);
  END IF;
  PERFORM set_config('app.payment_review', 'off', true);
END $$;
REVOKE ALL ON FUNCTION public.verify_booking_payment(uuid, boolean, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.verify_booking_payment(uuid, boolean, text) TO authenticated;