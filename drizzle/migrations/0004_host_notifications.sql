CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  read boolean NOT NULL DEFAULT false,
  bike_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own notifications read" ON public.notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own notifications update" ON public.notifications FOR UPDATE TO authenticated USING (user_id = auth.uid());
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;

CREATE OR REPLACE FUNCTION public.review_listing(p_bike_id uuid, p_approve boolean, p_id_checked boolean, p_licence_checked boolean, p_photos_checked boolean, p_note text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
 v_owner uuid;
 v_old text;
 v_new text;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
 IF NOT p_approve AND length(trim(p_note)) = 0 THEN RAISE EXCEPTION 'Add a reason for rejection'; END IF;
 UPDATE public.listing_reviews SET id_checked = p_id_checked, licence_checked = p_licence_checked, photos_checked = p_photos_checked, review_note = left(p_note,1500), reviewed_by = auth.uid(), reviewed_at = now() WHERE bike_id = p_bike_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Review submission missing'; END IF;
 SELECT owner_id, approval_status INTO v_owner, v_old FROM public.bikes WHERE id = p_bike_id;
 v_new := CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END;
 UPDATE public.bikes SET approval_status = v_new WHERE id = p_bike_id;
 IF v_owner IS NOT NULL AND v_old IS DISTINCT FROM v_new THEN
  INSERT INTO public.notifications(user_id, bike_id, title, body) VALUES (
   v_owner, p_bike_id,
   CASE WHEN p_approve THEN 'Listing approved' ELSE 'Changes needed' END,
   CASE WHEN p_approve THEN 'Your ID, licence and bike photos passed review. Your listing is now live for renters.' ELSE 'Your listing needs changes: ' || left(trim(p_note), 300) END
  );
 END IF;
END
$function$;