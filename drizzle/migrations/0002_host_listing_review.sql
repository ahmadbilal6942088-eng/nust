ALTER TABLE public.bikes ADD COLUMN approval_status text NOT NULL DEFAULT 'pending';
ALTER TABLE public.bikes ADD COLUMN bike_photo_paths text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.platform_settings ALTER COLUMN security_deposit SET DEFAULT 1000;
CREATE TABLE public.listing_reviews (bike_id uuid PRIMARY KEY REFERENCES public.bikes(id) ON DELETE CASCADE, owner_id uuid NOT NULL, id_path text NOT NULL, licence_path text NOT NULL, id_checked boolean NOT NULL DEFAULT false, licence_checked boolean NOT NULL DEFAULT false, photos_checked boolean NOT NULL DEFAULT false, review_note text NOT NULL DEFAULT '', reviewed_by uuid, reviewed_at timestamptz, submitted_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE ON public.listing_reviews TO authenticated;
GRANT ALL ON public.listing_reviews TO service_role;
ALTER TABLE public.listing_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners and admins read review" ON public.listing_reviews FOR SELECT TO authenticated USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Owner submits review" ON public.listing_reviews FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid() AND EXISTS (SELECT 1 FROM public.bikes b WHERE b.id = bike_id AND b.owner_id = auth.uid()));
CREATE POLICY "Owner resubmits or admin reviews" ON public.listing_reviews FOR UPDATE TO authenticated USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin')) WITH CHECK (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY "Bikes readable" ON public.bikes;
CREATE POLICY "Approved bikes public" ON public.bikes FOR SELECT TO anon, authenticated USING (approval_status = 'approved');
CREATE POLICY "Owner and admin read all bike states" ON public.bikes FOR SELECT TO authenticated USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin updates bikes" ON public.bikes FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE OR REPLACE FUNCTION public.guard_listing_review() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF TG_OP = 'INSERT' THEN
  NEW.id_checked := false; NEW.licence_checked := false; NEW.photos_checked := false; NEW.review_note := ''; NEW.reviewed_by := null; NEW.reviewed_at := null;
 ELSIF NOT public.has_role(auth.uid(), 'admin') THEN
  NEW.bike_id := OLD.bike_id; NEW.owner_id := OLD.owner_id;
  NEW.id_checked := false; NEW.licence_checked := false; NEW.photos_checked := false; NEW.review_note := ''; NEW.reviewed_by := null; NEW.reviewed_at := null;
  UPDATE public.bikes SET approval_status = 'pending' WHERE id = OLD.bike_id;
 END IF;
 IF NEW.id_path NOT LIKE NEW.owner_id::text || '/%' OR NEW.licence_path NOT LIKE NEW.owner_id::text || '/%' THEN RAISE EXCEPTION 'Invalid document ownership'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER listing_review_guard BEFORE INSERT OR UPDATE ON public.listing_reviews FOR EACH ROW EXECUTE FUNCTION public.guard_listing_review();
CREATE OR REPLACE FUNCTION public.guard_bike_approval() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.listing_reviews; p text;
BEGIN
 IF TG_OP = 'INSERT' THEN NEW.approval_status := 'pending';
 ELSE
  NEW.owner_id := OLD.owner_id;
  IF NOT public.has_role(auth.uid(), 'admin') THEN
   IF NEW.approval_status IS DISTINCT FROM OLD.approval_status AND NEW.approval_status <> 'pending' THEN RAISE EXCEPTION 'Only admins may approve listings'; END IF;
   IF (NEW.title, NEW.model, NEW.description, NEW.location, NEW.image_url, NEW.bike_photo_paths, NEW.helmet_included) IS DISTINCT FROM (OLD.title, OLD.model, OLD.description, OLD.location, OLD.image_url, OLD.bike_photo_paths, OLD.helmet_included) THEN NEW.approval_status := 'pending'; END IF;
  END IF;
 END IF;
 IF NEW.approval_status NOT IN ('pending','approved','rejected') THEN RAISE EXCEPTION 'Invalid approval status'; END IF;
 FOREACH p IN ARRAY NEW.bike_photo_paths LOOP
  IF p NOT LIKE NEW.owner_id::text || '/%' THEN RAISE EXCEPTION 'Invalid photo ownership'; END IF;
 END LOOP;
 IF NEW.approval_status = 'approved' AND (TG_OP = 'INSERT' OR OLD.approval_status IS DISTINCT FROM NEW.approval_status) THEN
  SELECT * INTO r FROM public.listing_reviews WHERE bike_id = NEW.id;
  IF r.bike_id IS NULL OR NOT (r.id_checked AND r.licence_checked AND r.photos_checked) OR cardinality(NEW.bike_photo_paths) < 1 THEN RAISE EXCEPTION 'ID, licence and bike photos must all pass review'; END IF;
  IF NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'host-evidence' AND name = r.id_path) OR NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'host-evidence' AND name = r.licence_path) THEN RAISE EXCEPTION 'Required documents are missing'; END IF;
  FOREACH p IN ARRAY NEW.bike_photo_paths LOOP
   IF NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'host-evidence' AND name = p) THEN RAISE EXCEPTION 'Bike photo missing'; END IF;
  END LOOP;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER bike_approval_guard BEFORE INSERT OR UPDATE ON public.bikes FOR EACH ROW EXECUTE FUNCTION public.guard_bike_approval();
CREATE OR REPLACE FUNCTION public.review_listing(p_bike_id uuid, p_approve boolean, p_id_checked boolean, p_licence_checked boolean, p_photos_checked boolean, p_note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
 IF NOT p_approve AND length(trim(p_note)) = 0 THEN RAISE EXCEPTION 'Add a reason for rejection'; END IF;
 UPDATE public.listing_reviews SET id_checked = p_id_checked, licence_checked = p_licence_checked, photos_checked = p_photos_checked, review_note = left(p_note,1500), reviewed_by = auth.uid(), reviewed_at = now() WHERE bike_id = p_bike_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Review submission missing'; END IF;
 UPDATE public.bikes SET approval_status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END WHERE id = p_bike_id;
END $$;
REVOKE ALL ON FUNCTION public.review_listing(uuid,boolean,boolean,boolean,boolean,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.review_listing(uuid,boolean,boolean,boolean,boolean,text) TO authenticated;
CREATE POLICY "Host uploads evidence" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'host-evidence' AND (storage.foldername(name))[1] = auth.uid()::text AND lower(storage.extension(name)) IN ('jpg','jpeg','png','webp'));
CREATE POLICY "Evidence owner and admin reads" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'host-evidence' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.has_role(auth.uid(),'admin')));
CREATE POLICY "Approved bike photos readable" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'host-evidence' AND EXISTS (SELECT 1 FROM public.bikes b WHERE b.approval_status = 'approved' AND name = ANY(b.bike_photo_paths)));
CREATE OR REPLACE FUNCTION public.require_approved_booking() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN IF NOT EXISTS (SELECT 1 FROM public.bikes WHERE id = NEW.bike_id AND approval_status = 'approved') THEN RAISE EXCEPTION 'Listing has not been approved'; END IF; RETURN NEW; END $$;
CREATE TRIGGER bookings_approved_only BEFORE INSERT ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.require_approved_booking();