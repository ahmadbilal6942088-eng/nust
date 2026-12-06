CREATE OR REPLACE FUNCTION public.price_booking()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare b public.bikes; s public.platform_settings; rate numeric;
begin
  if tg_op = 'UPDATE' then
    new.bike_id := old.bike_id; new.renter_id := old.renter_id; new.owner_id := old.owner_id;
    new.tier := old.tier; new.quantity := old.quantity; new.start_at := old.start_at;
    new.rental_price := old.rental_price; new.commission := old.commission; new.service_fee := old.service_fee;
    new.host_payout := old.host_payout; new.total := old.total;
    return new;
  end if;
  select * into b from public.bikes where id = new.bike_id;
  if b.id is null or not b.available then raise exception 'Bike not available'; end if;
  if b.owner_id = new.renter_id then raise exception 'You cannot rent your own bike'; end if;
  select * into s from public.platform_settings where id = 1;
  rate := case new.tier when 'hourly' then b.hourly_rate when 'daily' then b.daily_rate else b.weekend_rate end;
  new.owner_id := b.owner_id;
  new.status := 'requested';
  new.rental_price := rate * new.quantity;
  new.commission := round(new.rental_price * s.commission_pct / 100);
  new.host_payout := new.rental_price - new.commission;
  new.service_fee := 0;
  new.total := new.rental_price;
  return new;
end $function$;
COMMENT ON COLUMN public.platform_settings.service_fee IS 'DEPRECATED: no extra renter fee is charged for new bookings.';
COMMENT ON COLUMN public.bookings.service_fee IS 'Historical extra renter fee; new bookings always use zero. Existing booked prices remain unchanged.';