-- Farmer transportation for accepted bulk interests, and free-vegetable sharing.
-- Run after 20261230_005_payments_and_community.sql.

create table if not exists public.transportation (
  id uuid primary key default gen_random_uuid(),
  interest_id uuid not null unique references public.requirement_interests(id) on delete restrict,
  requirement_id uuid not null references public.bulk_requirements(id) on delete restrict,
  farmer_id uuid not null references public.profiles(id) on delete restrict,
  bulk_buyer_id uuid not null references public.profiles(id) on delete restrict,
  crop text not null,
  quantity_text text not null,
  transport_type text not null,
  pickup_location text not null,
  delivery_location text not null,
  pickup_date date not null,
  pickup_time text not null,
  transport_cost numeric(12,2) not null check (transport_cost >= 0 and transport_cost <= 1000000),
  vehicle_number text not null,
  driver_name text not null,
  driver_phone text,
  status text not null default 'arranged' check (status in ('arranged', 'confirmed')),
  delivery_status text not null default 'pending' check (delivery_status in ('pending', 'dispatched', 'in_transit', 'delivered')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.free_listings (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null references public.profiles(id) on delete restrict,
  vegetable_name text not null check (char_length(vegetable_name) between 2 and 80),
  quantity numeric(12,3) not null check (quantity >= 0 and quantity <= 100000),
  unit text not null check (unit in ('kg', 'g', 'bunch', 'pieces')),
  pickup_location text not null,
  pickup_date date not null,
  pickup_time text not null,
  image_path text,
  image_url text,
  status text not null default 'available' check (status in ('available', 'unavailable', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.free_requests (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.free_listings(id) on delete restrict,
  requester_id uuid not null references public.profiles(id) on delete restrict,
  requester_role text not null check (requester_role in ('client', 'bulk_buyer')),
  quantity numeric(12,3) not null check (quantity > 0),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'collected', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists free_listings_farmer_idx on public.free_listings(farmer_id, created_at desc);
create index if not exists free_requests_listing_idx on public.free_requests(listing_id, created_at desc);
create index if not exists free_requests_requester_idx on public.free_requests(requester_id, created_at desc);

drop trigger if exists transportation_set_updated_at on public.transportation;
create trigger transportation_set_updated_at before update on public.transportation
for each row execute function public.set_updated_at();
drop trigger if exists free_listings_set_updated_at on public.free_listings;
create trigger free_listings_set_updated_at before update on public.free_listings
for each row execute function public.set_updated_at();
drop trigger if exists free_requests_set_updated_at on public.free_requests;
create trigger free_requests_set_updated_at before update on public.free_requests
for each row execute function public.set_updated_at();

alter table public.transportation enable row level security;
alter table public.free_listings enable row level security;
alter table public.free_requests enable row level security;

drop policy if exists "transport participants can read" on public.transportation;
create policy "transport participants can read" on public.transportation
  for select to authenticated using (farmer_id = auth.uid() or bulk_buyer_id = auth.uid());

drop policy if exists "available free listings are visible" on public.free_listings;
create policy "available free listings are visible" on public.free_listings
  for select to authenticated using (status <> 'removed' or farmer_id = auth.uid());

drop policy if exists "free request participants can read" on public.free_requests;
create policy "free request participants can read" on public.free_requests
  for select to authenticated using (
    requester_id = auth.uid()
    or exists (select 1 from public.free_listings listing where listing.id = listing_id and listing.farmer_id = auth.uid())
  );

grant select, insert, update, delete on public.transportation to service_role;
grant select, insert, update, delete on public.free_listings to service_role;
grant select, insert, update, delete on public.free_requests to service_role;

create or replace function public.accept_free_request(p_request_id uuid, p_farmer_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  current_request public.free_requests%rowtype;
  current_listing public.free_listings%rowtype;
begin
  select * into current_request from public.free_requests where id = p_request_id for update;
  if not found or current_request.status <> 'pending' then
    raise exception 'Request not found';
  end if;
  select * into current_listing from public.free_listings where id = current_request.listing_id for update;
  if not found or current_listing.farmer_id <> p_farmer_id or current_listing.status = 'removed' then
    raise exception 'Listing not found';
  end if;
  if current_listing.quantity < current_request.quantity then
    raise exception 'Not enough quantity available';
  end if;
  update public.free_listings
  set quantity = quantity - current_request.quantity,
      status = case when quantity - current_request.quantity > 0 then 'available' else 'unavailable' end
  where id = current_listing.id;
  update public.free_requests set status = 'accepted' where id = p_request_id;
end;
$$;

create or replace function public.cancel_free_request(p_request_id uuid, p_requester_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  current_request public.free_requests%rowtype;
begin
  select * into current_request from public.free_requests where id = p_request_id for update;
  if not found or current_request.requester_id <> p_requester_id then
    raise exception 'Request not found';
  end if;
  if current_request.status not in ('pending', 'accepted') then
    raise exception 'Only pending or accepted requests can be cancelled';
  end if;
  if current_request.status = 'accepted' then
    update public.free_listings
    set quantity = quantity + current_request.quantity,
        status = 'available'
    where id = current_request.listing_id and status <> 'removed';
  end if;
  update public.free_requests set status = 'cancelled' where id = p_request_id;
end;
$$;

revoke all on function public.accept_free_request(uuid, uuid) from public, anon, authenticated;
revoke all on function public.cancel_free_request(uuid, uuid) from public, anon, authenticated;
grant execute on function public.accept_free_request(uuid, uuid) to service_role;
grant execute on function public.cancel_free_request(uuid, uuid) to service_role;
