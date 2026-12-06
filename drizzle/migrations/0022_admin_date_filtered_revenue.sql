ALTER TABLE public.bookings ADD COLUMN completed_at timestamptz;
UPDATE public.bookings SET completed_at=coalesce(returned_at,created_at) WHERE status='completed' AND completed_at IS NULL;
COMMENT ON COLUMN public.bookings.completed_at IS 'Admin revenue recognition date: actual completion for new rides; historical completed rides use returned_at or created_at fallback.';
CREATE FUNCTION public.record_booking_completion() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='INSERT' THEN NEW.completed_at:=NULL;
 ELSE
  NEW.completed_at:=OLD.completed_at;
  IF NEW.status='completed' AND OLD.status IS DISTINCT FROM 'completed' THEN NEW.completed_at:=now(); END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER z_bookings_completion_clock BEFORE INSERT OR UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.record_booking_completion();
CREATE FUNCTION public.admin_revenue_report(p_from date,p_to date)
RETURNS TABLE(day date,completed_rides bigint,rental_total numeric,platform_revenue numeric,host_payouts numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Only the platform admin can view revenue'; END IF;
 IF p_from IS NULL OR p_to IS NULL OR p_from>p_to THEN RAISE EXCEPTION 'Choose a valid date range'; END IF;
 RETURN QUERY SELECT (b.completed_at AT TIME ZONE 'Asia/Karachi')::date,count(*),coalesce(sum(b.rental_price),0),coalesce(sum(b.commission+b.service_fee),0),coalesce(sum(b.host_payout),0)
 FROM public.bookings b WHERE b.status='completed' AND b.completed_at >= (p_from::timestamp AT TIME ZONE 'Asia/Karachi') AND b.completed_at < ((p_to+1)::timestamp AT TIME ZONE 'Asia/Karachi')
 GROUP BY (b.completed_at AT TIME ZONE 'Asia/Karachi')::date ORDER BY 1 DESC;
END $$;
REVOKE ALL ON FUNCTION public.admin_revenue_report(date,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_revenue_report(date,date) TO authenticated;