CREATE TABLE public.chat_acceptances (
  requester_id uuid NOT NULL,
  owner_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (requester_id, owner_id)
);
GRANT SELECT, INSERT, DELETE ON public.chat_acceptances TO authenticated;
GRANT ALL ON public.chat_acceptances TO service_role;
ALTER TABLE public.chat_acceptances ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Either party can read acceptance" ON public.chat_acceptances FOR SELECT TO authenticated
  USING (auth.uid() = requester_id OR auth.uid() = owner_id);
CREATE POLICY "Owner accepts chat" ON public.chat_acceptances FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "Owner can revoke acceptance" ON public.chat_acceptances FOR DELETE TO authenticated
  USING (auth.uid() = owner_id);

CREATE OR REPLACE FUNCTION public.get_chat_phone(p_partner uuid)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT cp.phone FROM public.contact_phones cp
  WHERE cp.user_id = p_partner AND auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.chat_acceptances ca
    WHERE (ca.requester_id = auth.uid() AND ca.owner_id = p_partner)
       OR (ca.requester_id = p_partner AND ca.owner_id = auth.uid()))
$$;