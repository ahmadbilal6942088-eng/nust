create type public.app_role as enum ('admin','user');

create table public.profiles (
  id uuid primary key,
  full_name text not null default '',
  created_at timestamptz not null default now()
);
grant select on public.profiles to anon;
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Profiles readable" on public.profiles for select to anon, authenticated using (true);
create policy "Own profile insert" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "Own profile update" on public.profiles for update to authenticated using (id = auth.uid());

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Own roles readable" on public.user_roles for select to authenticated using (user_id = auth.uid());

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

create or replace function public.admin_exists()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where role = 'admin') $$;

create or replace function public.claim_owner_admin()
returns boolean language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then return false; end if;
  if exists (select 1 from public.user_roles where role = 'admin') then
    return public.has_role(auth.uid(), 'admin');
  end if;
  insert into public.user_roles(user_id, role) values (auth.uid(), 'admin');
  return true;
end $$;
revoke execute on function public.claim_owner_admin() from anon;

create table public.platform_settings (
  id int primary key default 1 check (id = 1),
  commission_pct numeric not null default 15,
  service_fee numeric not null default 100,
  security_deposit numeric not null default 2000,
  updated_at timestamptz not null default now()
);
grant select on public.platform_settings to anon, authenticated;
grant update on public.platform_settings to authenticated;
grant all on public.platform_settings to service_role;
alter table public.platform_settings enable row level security;
create policy "Settings readable" on public.platform_settings for select to anon, authenticated using (true);
create policy "Admin updates settings" on public.platform_settings for update to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
insert into public.platform_settings (id) values (1);

create table public.bikes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  title text not null,
  model text not null default '',
  description text not null default '',
  location text not null default 'NUST H-12',
  image_url text,
  hourly_rate numeric not null default 200,
  daily_rate numeric not null default 1500,
  weekend_rate numeric not null default 2800,
  helmet_included boolean not null default true,
  available boolean not null default true,
  created_at timestamptz not null default now()
);
grant select on public.bikes to anon;
grant select, insert, update, delete on public.bikes to authenticated;
grant all on public.bikes to service_role;
alter table public.bikes enable row level security;
create policy "Bikes readable" on public.bikes for select to anon, authenticated using (true);
create policy "Owner inserts bike" on public.bikes for insert to authenticated with check (owner_id = auth.uid());
create policy "Owner updates bike" on public.bikes for update to authenticated using (owner_id = auth.uid());
create policy "Owner deletes bike" on public.bikes for delete to authenticated using (owner_id = auth.uid());

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  bike_id uuid not null references public.bikes(id) on delete cascade,
  renter_id uuid not null,
  owner_id uuid not null,
  tier text not null check (tier in ('hourly','daily','weekend')),
  quantity int not null default 1 check (quantity between 1 and 72),
  start_at timestamptz not null,
  rental_price numeric not null default 0,
  commission numeric not null default 0,
  service_fee numeric not null default 0,
  host_payout numeric not null default 0,
  total numeric not null default 0,
  status text not null default 'requested' check (status in ('requested','confirmed','active','completed','cancelled','declined')),
  created_at timestamptz not null default now()
);
grant select, insert, update on public.bookings to authenticated;
grant all on public.bookings to service_role;
alter table public.bookings enable row level security;
create policy "Parties read bookings" on public.bookings for select to authenticated using (renter_id = auth.uid() or owner_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "Renter creates booking" on public.bookings for insert to authenticated with check (renter_id = auth.uid());
create policy "Parties update bookings" on public.bookings for update to authenticated using (renter_id = auth.uid() or owner_id = auth.uid());

create or replace function public.price_booking()
returns trigger language plpgsql security definer set search_path = public
as $$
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
  new.service_fee := s.service_fee;
  new.total := new.rental_price + s.service_fee;
  return new;
end $$;
create trigger bookings_price before insert or update on public.bookings for each row execute function public.price_booking();

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  bike_id uuid references public.bikes(id) on delete set null,
  sender_id uuid not null,
  recipient_id uuid not null,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
grant select, insert on public.messages to authenticated;
grant all on public.messages to service_role;
alter table public.messages enable row level security;
create policy "Parties read messages" on public.messages for select to authenticated using (sender_id = auth.uid() or recipient_id = auth.uid());
create policy "Sender writes message" on public.messages for insert to authenticated with check (sender_id = auth.uid() and recipient_id <> auth.uid());

alter publication supabase_realtime add table public.bikes, public.bookings, public.messages, public.platform_settings;