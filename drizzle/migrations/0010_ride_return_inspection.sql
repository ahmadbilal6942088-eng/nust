ALTER TABLE public.bookings ADD COLUMN return_note text NOT NULL DEFAULT '';
ALTER TABLE public.bookings ADD COLUMN returned_at timestamptz;
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
ALTER TABLE public.bookings ADD CONSTRAINT bookings_status_check CHECK (status = ANY (ARRAY['requested','confirmed','active','returned','not_received','completed','cancelled','declined']));

CREATE OR REPLACE FUNCTION public.guard_booking_status()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  if new.status is distinct from old.status then
    if auth.uid() = old.renter_id and auth.uid() <> old.owner_id then
      if (new.status = 'cancelled' and old.status in ('requested','confirmed'))
         or (new.status = 'returned' and old.status = 'active') then
        null;
      else
        raise exception 'Renters can only cancel a booking or end an active ride';
      end if;
      if new.status = 'returned' then new.returned_at := now(); end if;
    elsif auth.uid() = old.owner_id then
      if (new.status in ('confirmed','declined') and old.status = 'requested')
         or (new.status = 'active' and old.status = 'confirmed')
         or (new.status = 'cancelled' and old.status in ('requested','confirmed'))
         or (new.status = 'completed' and old.status in ('returned','not_received'))
         or (new.status = 'not_received' and old.status = 'returned') then
        null;
      else
        raise exception 'The renter must end the ride before you can inspect the bike';
      end if;
      if new.status = 'not_received' and length(trim(coalesce(new.return_note,''))) = 0 then
        raise exception 'Add a note explaining what is wrong';
      end if;
    end if;

    if new.status = 'returned' then
      insert into public.notifications(user_id, title, body, bike_id)
      values (old.owner_id, 'Ride ended — inspect your bike', 'The renter has ended the ride. Inspect the bike, then tap Bike received or Not received.', old.bike_id);
    elsif new.status = 'completed' and old.status in ('returned','not_received') then
      insert into public.notifications(user_id, title, body, bike_id)
      values (old.renter_id, 'Bike received', 'The owner inspected and received the bike. Your ride is complete.', old.bike_id);
    elsif new.status = 'not_received' then
      insert into public.notifications(user_id, title, body, bike_id)
      values (old.renter_id, 'Bike not received', 'The owner reported a problem: ' || new.return_note, old.bike_id);
    end if;
  end if;
  return new;
end $function$;