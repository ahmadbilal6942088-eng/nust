CREATE TABLE public.renter_verifications (
 user_id uuid PRIMARY KEY, full_name text NOT NULL, university text NOT NULL, student_number text NOT NULL, cnic_number text NOT NULL, student_card_path text NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')), review_note text NOT NULL DEFAULT '', submitted_at timestamptz NOT NULL DEFAULT now(), reviewed_at timestamptz, reviewed_by uuid
);
GRANT SELECT, INSERT, UPDATE ON public.renter_verifications TO authenticated;
GRANT ALL ON public.renter_verifications TO service_role;
ALTER TABLE public.renter_verifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own identity or admin reads" ON public.renter_verifications FOR SELECT TO authenticated USING (user_id=auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Submit own identity" ON public.renter_verifications FOR INSERT TO authenticated WITH CHECK (user_id=auth.uid());
CREATE POLICY "Resubmit own identity or admin review" ON public.renter_verifications FOR UPDATE TO authenticated USING (user_id=auth.uid() OR public.has_role(auth.uid(),'admin')) WITH CHECK (user_id=auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Upload private student card" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='renter-verification' AND (storage.foldername(name))[1]=auth.uid()::text);
CREATE POLICY "Own student card or admin read" ON storage.objects FOR SELECT TO authenticated USING (bucket_id='renter-verification' AND ((storage.foldername(name))[1]=auth.uid()::text OR public.has_role(auth.uid(),'admin')));
CREATE FUNCTION public.guard_renter_verification() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' AND current_setting('app.identity_review',true)='on' AND public.has_role(auth.uid(),'admin') THEN RETURN NEW; END IF;
 IF NEW.user_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Submit your own identity details'; END IF;
 IF TG_OP='UPDATE' AND OLD.status NOT IN ('rejected','pending') THEN RAISE EXCEPTION 'Approved identity cannot be changed'; END IF;
 IF NEW.cnic_number !~ '^[0-9]{13}$' OR length(trim(NEW.full_name))<2 OR length(trim(NEW.university))<2 OR length(trim(NEW.student_number))<2 THEN RAISE EXCEPTION 'Enter name, university, student ID and a 13-digit CNIC number'; END IF;
 IF NEW.student_card_path NOT LIKE auth.uid()::text || '/%' OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='renter-verification' AND name=NEW.student_card_path) THEN RAISE EXCEPTION 'Upload your student card first'; END IF;
 NEW.status:='pending'; NEW.review_note:=''; NEW.reviewed_by:=NULL; NEW.reviewed_at:=NULL; NEW.submitted_at:=now();
 INSERT INTO public.notifications(user_id,title,body) SELECT user_id,'Renter verification pending','A student submitted identity details for review.' FROM public.user_roles WHERE role='admin';
 RETURN NEW;
END $$;
CREATE TRIGGER renter_verification_guard BEFORE INSERT OR UPDATE ON public.renter_verifications FOR EACH ROW EXECUTE FUNCTION public.guard_renter_verification();
CREATE FUNCTION public.review_renter_verification(p_user_id uuid,p_approve boolean,p_note text DEFAULT '') RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Only the platform admin can review identities'; END IF;
 IF NOT p_approve AND length(trim(coalesce(p_note,'')))=0 THEN RAISE EXCEPTION 'Add a reason for rejection'; END IF;
 PERFORM set_config('app.identity_review','on',true);
 UPDATE public.renter_verifications SET status=CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,review_note=left(coalesce(p_note,''),500),reviewed_at=now(),reviewed_by=auth.uid() WHERE user_id=p_user_id AND status='pending';
 IF NOT FOUND THEN RAISE EXCEPTION 'No identity waiting for review'; END IF;
 PERFORM set_config('app.identity_review','off',true);
 INSERT INTO public.notifications(user_id,title,body) VALUES(p_user_id,CASE WHEN p_approve THEN 'Renter verified' ELSE 'Verification needs changes' END,CASE WHEN p_approve THEN 'You can now request a bike booking.' ELSE left(p_note,500) END);
END $$;
REVOKE ALL ON FUNCTION public.review_renter_verification(uuid,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.review_renter_verification(uuid,boolean,text) TO authenticated;
CREATE TABLE public.cancellation_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), booking_id uuid NOT NULL REFERENCES public.bookings(id), requester_id uuid NOT NULL, reason text NOT NULL, details text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')), review_note text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), reviewed_at timestamptz, reviewed_by uuid
);
GRANT SELECT ON public.cancellation_requests TO authenticated;
GRANT ALL ON public.cancellation_requests TO service_role;
ALTER TABLE public.cancellation_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Parties and admin read cancellation" ON public.cancellation_requests FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin') OR EXISTS(SELECT 1 FROM public.bookings b WHERE b.id=booking_id AND auth.uid() IN (b.renter_id,b.owner_id)));
CREATE UNIQUE INDEX cancellation_one_pending ON public.cancellation_requests(booking_id) WHERE status='pending';
ALTER TABLE public.bookings ADD COLUMN cancelled_at timestamptz;
CREATE OR REPLACE FUNCTION public.guard_booking_status() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.status IS DISTINCT FROM OLD.status THEN
  IF NEW.status='cancelled' THEN
   IF current_setting('app.cancellation_review',true) IS DISTINCT FROM 'on' OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Request cancellation with a reason for admin approval'; END IF;
   IF OLD.status NOT IN ('requested','confirmed','active') THEN RAISE EXCEPTION 'This booking cannot be cancelled'; END IF;
  ELSIF current_setting('app.payment_review',true)='on' AND public.has_role(auth.uid(),'admin') AND NEW.status='confirmed' AND OLD.status='requested' THEN NULL;
  ELSIF auth.uid()=OLD.renter_id AND NEW.status='returned' AND OLD.status='active' THEN NEW.returned_at:=now();
  ELSIF auth.uid()=OLD.owner_id AND ((NEW.status IN ('confirmed','declined') AND OLD.status='requested') OR (NEW.status='active' AND OLD.status='confirmed') OR (NEW.status IN ('completed') AND OLD.status IN ('returned','not_received')) OR (NEW.status='not_received' AND OLD.status='returned')) THEN
   IF NEW.status='not_received' AND length(trim(coalesce(NEW.return_note,'')))=0 THEN RAISE EXCEPTION 'Add a note explaining what is wrong'; END IF;
  ELSE RAISE EXCEPTION 'This booking transition is not permitted'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION public.guard_booking_review_fields() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='INSERT' THEN NEW.cancelled_at:=NULL;
 ELSE
  IF ROW(NEW.bike_id,NEW.owner_id,NEW.renter_id,NEW.tier,NEW.quantity,NEW.start_at) IS DISTINCT FROM ROW(OLD.bike_id,OLD.owner_id,OLD.renter_id,OLD.tier,OLD.quantity,OLD.start_at) THEN RAISE EXCEPTION 'Booked parties and duration cannot be changed'; END IF;
  IF NEW.cancelled_at IS DISTINCT FROM OLD.cancelled_at AND (current_setting('app.cancellation_review',true) IS DISTINCT FROM 'on' OR NOT public.has_role(auth.uid(),'admin')) THEN RAISE EXCEPTION 'Only admin approval stops the cancellation clock'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER a_booking_review_fields BEFORE INSERT OR UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.guard_booking_review_fields();
CREATE FUNCTION public.request_booking_cancellation(p_booking_id uuid,p_reason text,p_details text DEFAULT '') RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE b public.bookings;
BEGIN
 SELECT * INTO b FROM public.bookings WHERE id=p_booking_id FOR UPDATE;
 IF NOT FOUND OR auth.uid() IS NULL OR auth.uid() NOT IN (b.renter_id,b.owner_id) THEN RAISE EXCEPTION 'Only booking parties can request cancellation'; END IF;
 IF b.status NOT IN ('requested','confirmed','active') THEN RAISE EXCEPTION 'This booking cannot be cancelled'; END IF;
 IF p_reason NOT IN ('Plans changed','Bike unavailable','Safety concern','Emergency','Other') OR (p_reason='Other' AND length(trim(coalesce(p_details,'')))<5) THEN RAISE EXCEPTION 'Choose a reason and explain Other'; END IF;
 INSERT INTO public.cancellation_requests(booking_id,requester_id,reason,details) VALUES(b.id,auth.uid(),p_reason,left(coalesce(p_details,''),500));
 INSERT INTO public.notifications(user_id,title,body,bike_id) SELECT user_id,'Cancellation to review',p_reason,b.bike_id FROM public.user_roles WHERE role='admin';
END $$;
CREATE FUNCTION public.review_booking_cancellation(p_request_id uuid,p_approve boolean,p_note text DEFAULT '') RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.cancellation_requests; b public.bookings;
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Only the platform admin can approve cancellation'; END IF;
 SELECT * INTO r FROM public.cancellation_requests WHERE id=p_request_id FOR UPDATE;
 IF NOT FOUND OR r.status<>'pending' THEN RAISE EXCEPTION 'No cancellation waiting for review'; END IF;
 SELECT * INTO b FROM public.bookings WHERE id=r.booking_id FOR UPDATE;
 IF NOT p_approve AND length(trim(coalesce(p_note,'')))=0 THEN RAISE EXCEPTION 'Add a rejection reason'; END IF;
 IF p_approve THEN
  IF b.status NOT IN ('requested','confirmed','active') THEN RAISE EXCEPTION 'Ride already ended; reject this request instead'; END IF;
  PERFORM set_config('app.cancellation_review','on',true);
  UPDATE public.bookings SET status='cancelled',cancelled_at=now() WHERE id=b.id;
  PERFORM set_config('app.cancellation_review','off',true);
 END IF;
 UPDATE public.cancellation_requests SET status=CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,review_note=left(coalesce(p_note,''),500),reviewed_at=now(),reviewed_by=auth.uid() WHERE id=r.id;
 INSERT INTO public.notifications(user_id,title,body,bike_id) VALUES(b.renter_id,CASE WHEN p_approve THEN 'Cancellation approved' ELSE 'Cancellation rejected' END,left(coalesce(p_note,''),500),b.bike_id),(b.owner_id,CASE WHEN p_approve THEN 'Cancellation approved' ELSE 'Cancellation rejected' END,left(coalesce(p_note,''),500),b.bike_id);
END $$;
REVOKE ALL ON FUNCTION public.request_booking_cancellation(uuid,text,text),public.review_booking_cancellation(uuid,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.request_booking_cancellation(uuid,text,text),public.review_booking_cancellation(uuid,boolean,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.verify_booking_payment(p_booking_id uuid,p_approve boolean,p_note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE b public.bookings;
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Only the platform admin can verify payments'; END IF;
 SELECT * INTO b FROM public.bookings WHERE id=p_booking_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Booking not found'; END IF;
 IF b.payment_status<>'submitted' THEN RAISE EXCEPTION 'No payment waiting for review'; END IF;
 IF NOT p_approve AND length(trim(coalesce(p_note,'')))=0 THEN RAISE EXCEPTION 'Add a note for the renter'; END IF;
 PERFORM set_config('app.payment_review','on',true);
 UPDATE public.bookings SET payment_status=CASE WHEN p_approve THEN 'verified' ELSE 'rejected' END,payment_verified_at=CASE WHEN p_approve THEN now() ELSE NULL END,payment_note=left(coalesce(p_note,''),300),status=CASE WHEN p_approve AND status='requested' THEN 'confirmed' ELSE status END WHERE id=b.id;
 PERFORM set_config('app.payment_review','off',true);
 INSERT INTO public.notifications(user_id,title,body,bike_id) VALUES (b.renter_id,CASE WHEN p_approve THEN 'Payment verified' ELSE 'Payment not found' END,CASE WHEN p_approve THEN 'CampusRide verified your payment.' ELSE left(p_note,300) END,b.bike_id),(b.owner_id,'Payment reviewed',CASE WHEN p_approve THEN 'The admin verified the rental payment.' ELSE 'The renter must check their payment.' END,b.bike_id);
END $$;
CREATE OR REPLACE FUNCTION public.notify_owner_payment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.payment_status='submitted' AND OLD.payment_status IS DISTINCT FROM 'submitted' THEN
 INSERT INTO public.notifications(user_id,title,body,bike_id) VALUES(NEW.owner_id,'Payment awaiting admin','The renter submitted payment; CampusRide admin will verify it.',NEW.bike_id);
 END IF; RETURN NEW;
END $$;
CREATE FUNCTION public.require_verified_renter() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.contact_phones WHERE user_id=NEW.renter_id AND length(trim(phone))>=7) THEN RAISE EXCEPTION 'Save your phone number before booking'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.renter_verifications WHERE user_id=NEW.renter_id AND status='approved') THEN RAISE EXCEPTION 'Submit renter identity details in Settings and wait for admin approval before booking'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER bookings_require_verified_renter BEFORE INSERT ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.require_verified_renter();
CREATE FUNCTION public.validate_contact_phone() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.phone !~ '^\+?[0-9 ]{7,16}$' THEN RAISE EXCEPTION 'Enter a valid phone number'; END IF; RETURN NEW; END $$;
CREATE TRIGGER contact_phone_validation BEFORE INSERT OR UPDATE ON public.contact_phones FOR EACH ROW EXECUTE FUNCTION public.validate_contact_phone();