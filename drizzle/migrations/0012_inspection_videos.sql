CREATE TABLE public.booking_inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('pickup','return')),
  video_path text NOT NULL UNIQUE,
  renter_id uuid NOT NULL,
  owner_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  owner_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
GRANT SELECT, INSERT, UPDATE ON public.booking_inspections TO authenticated;
GRANT ALL ON public.booking_inspections TO service_role;
ALTER TABLE public.booking_inspections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Parties read inspections" ON public.booking_inspections FOR SELECT TO authenticated USING (renter_id = auth.uid() OR owner_id = auth.uid());
CREATE POLICY "Renter submits inspection" ON public.booking_inspections FOR INSERT TO authenticated WITH CHECK (
  renter_id = auth.uid() AND status = 'pending'
  AND video_path LIKE auth.uid()::text || '/%'
  AND EXISTS (SELECT 1 FROM public.bookings b WHERE b.id = booking_id AND b.renter_id = auth.uid() AND b.owner_id = booking_inspections.owner_id
    AND ((kind = 'pickup' AND b.status IN ('requested','confirmed')) OR (kind = 'return' AND b.status = 'active'))));
CREATE POLICY "Owner reviews inspection" ON public.booking_inspections FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

CREATE OR REPLACE FUNCTION public.guard_inspection_review()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
begin
  if new.booking_id <> old.booking_id or new.kind <> old.kind or new.video_path <> old.video_path or new.renter_id <> old.renter_id or new.owner_id <> old.owner_id then
    raise exception 'Inspection details cannot be changed';
  end if;
  if new.status is distinct from old.status then
    if new.status = 'rejected' and length(trim(new.owner_note)) = 0 then
      raise exception 'Add a note explaining what the renter should re-record';
    end if;
    new.reviewed_at := now();
    insert into public.notifications(user_id, title, body)
    values (old.renter_id,
      case when new.status = 'approved' then 'Inspection video approved' else 'Inspection video needs a re-record' end,
      case when new.status = 'approved' then 'The owner approved your 360° ' || old.kind || ' video.' else 'Owner note: ' || new.owner_note end);
  end if;
  return new;
end $$;
CREATE TRIGGER booking_inspections_guard BEFORE UPDATE ON public.booking_inspections FOR EACH ROW EXECUTE FUNCTION public.guard_inspection_review();

CREATE OR REPLACE FUNCTION public.notify_inspection_submitted()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
begin
  insert into public.notifications(user_id, title, body)
  values (new.owner_id, '360° ' || new.kind || ' video received', 'Watch the inspection video in chat and approve it or ask for a re-record.');
  return new;
end $$;
CREATE TRIGGER booking_inspections_notify AFTER INSERT ON public.booking_inspections FOR EACH ROW EXECUTE FUNCTION public.notify_inspection_submitted();

CREATE OR REPLACE FUNCTION public.guard_booking_inspections()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
begin
  if new.status is distinct from old.status then
    if new.status = 'active' and not exists (select 1 from public.booking_inspections i where i.booking_id = old.id and i.kind = 'pickup' and i.status = 'approved') then
      raise exception 'Approve the renter''s 360° pickup video before handing over the keys';
    end if;
    if new.status = 'returned' and not exists (select 1 from public.booking_inspections i where i.booking_id = old.id and i.kind = 'return' and i.status <> 'rejected') then
      raise exception 'Share a 360° return video before ending the ride';
    end if;
    if new.status = 'completed' and old.status = 'returned' and not exists (select 1 from public.booking_inspections i where i.booking_id = old.id and i.kind = 'return' and i.status = 'approved') then
      raise exception 'Approve the 360° return video before marking the bike received';
    end if;
  end if;
  return new;
end $$;
CREATE TRIGGER bookings_inspection_gate BEFORE UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.guard_booking_inspections();

ALTER TABLE public.messages ADD COLUMN inspection_id uuid REFERENCES public.booking_inspections(id) ON DELETE SET NULL;

ALTER PUBLICATION supabase_realtime ADD TABLE public.booking_inspections;

CREATE POLICY "Renter uploads inspection video" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'inspection-videos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Parties view inspection video" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'inspection-videos' AND ((storage.foldername(name))[1] = auth.uid()::text
    OR EXISTS (SELECT 1 FROM public.booking_inspections i WHERE i.video_path = storage.objects.name AND (i.renter_id = auth.uid() OR i.owner_id = auth.uid()))));