CREATE TABLE public.contact_phones (
  user_id uuid PRIMARY KEY,
  phone text NOT NULL CHECK (phone ~ '^\+?[0-9 ]{7,16}$'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.contact_phones TO authenticated;
GRANT ALL ON public.contact_phones TO service_role;
ALTER TABLE public.contact_phones ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own phone read" ON public.contact_phones FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own phone insert" ON public.contact_phones FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own phone update" ON public.contact_phones FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own phone delete" ON public.contact_phones FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.get_chat_phone(p_partner uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT cp.phone FROM public.contact_phones cp
  WHERE cp.user_id = p_partner AND auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.messages m
    WHERE (m.sender_id = auth.uid() AND m.recipient_id = p_partner)
       OR (m.sender_id = p_partner AND m.recipient_id = auth.uid()))
$$;
REVOKE ALL ON FUNCTION public.get_chat_phone(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_chat_phone(uuid) TO authenticated;