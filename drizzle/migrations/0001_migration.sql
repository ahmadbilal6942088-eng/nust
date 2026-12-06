create or replace function public.guard_booking_status()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    if auth.uid() = old.renter_id and auth.uid() <> old.owner_id then
      if new.status <> 'cancelled' or old.status not in ('requested','confirmed') then
        raise exception 'Renters can only cancel requested or confirmed bookings';
      end if;
    elsif auth.uid() = old.owner_id then
      if new.status not in ('confirmed','declined','active','completed','cancelled') then
        raise exception 'Invalid status';
      end if;
    end if;
  end if;
  return new;
end $$;
create trigger bookings_status_guard before update on public.bookings for each row execute function public.guard_booking_status();