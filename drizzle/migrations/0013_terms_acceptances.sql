CREATE TABLE public.terms_acceptances (
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('renter','owner')),
  version text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, kind, version)
);
GRANT SELECT, INSERT ON public.terms_acceptances TO authenticated;
GRANT ALL ON public.terms_acceptances TO service_role;
ALTER TABLE public.terms_acceptances ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own terms read" ON public.terms_acceptances FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own terms accept" ON public.terms_acceptances FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.require_terms()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
begin
  if TG_TABLE_NAME = 'bookings' then
    if not exists (select 1 from public.terms_acceptances where user_id = new.renter_id and kind = 'renter') then
      raise exception 'Accept the renter terms and conditions before booking';
    end if;
  else
    if not exists (select 1 from public.terms_acceptances where user_id = new.owner_id and kind = 'owner') then
      raise exception 'Accept the bike owner terms and conditions before listing';
    end if;
  end if;
  return new;
end $$;
CREATE TRIGGER bookings_require_terms BEFORE INSERT ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.require_terms();
CREATE TRIGGER bikes_require_terms BEFORE INSERT ON public.bikes FOR EACH ROW EXECUTE FUNCTION public.require_terms();