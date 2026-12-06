CREATE OR REPLACE FUNCTION public.validate_evidence_categories() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE p text;
BEGIN
 IF TG_TABLE_NAME = 'bikes' THEN
  FOREACH p IN ARRAY NEW.bike_photo_paths LOOP
   IF p NOT LIKE NEW.owner_id::text || '/bikes/%' THEN RAISE EXCEPTION 'Only bike photos may appear on a listing'; END IF;
  END LOOP;
 ELSE
  IF NEW.id_path NOT LIKE NEW.owner_id::text || '/documents/%' OR NEW.licence_path NOT LIKE NEW.owner_id::text || '/documents/%' THEN RAISE EXCEPTION 'Identity evidence must use private document paths'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER evidence_category_check BEFORE INSERT OR UPDATE ON public.bikes FOR EACH ROW EXECUTE FUNCTION public.validate_evidence_categories();
CREATE TRIGGER evidence_category_check BEFORE INSERT OR UPDATE ON public.listing_reviews FOR EACH ROW EXECUTE FUNCTION public.validate_evidence_categories();
DROP POLICY "Approved bike photos readable" ON storage.objects;
CREATE POLICY "Approved bike photos readable" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'host-evidence' AND (storage.foldername(name))[2] = 'bikes' AND EXISTS (SELECT 1 FROM public.bikes b WHERE b.approval_status = 'approved' AND name = ANY(b.bike_photo_paths)));