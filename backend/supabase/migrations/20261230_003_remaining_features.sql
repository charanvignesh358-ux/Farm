-- Additive FarmXT features: farmer order actions, favorites, and report typing.
-- Safe to run after 20261225_001 and 20261225_002.

alter table public.user_reports
  add column if not exists reported_user_type text
    check (reported_user_type in ('farmer', 'customer'));

update public.user_reports
set reported_user_type = 'customer'
where reported_user_type is null;

alter table public.user_reports
  alter column reported_user_type set not null;

alter table public.user_reports
  drop constraint if exists user_reports_reason_length;
alter table public.user_reports
  add constraint user_reports_reason_length check (char_length(reason) between 2 and 80);
alter table public.user_reports
  drop constraint if exists user_reports_name_length;
alter table public.user_reports
  add constraint user_reports_name_length check (char_length(reported_name) between 2 and 100);
alter table public.user_reports
  drop constraint if exists user_reports_description_length;
alter table public.user_reports
  add constraint user_reports_description_length check (char_length(coalesce(description, '')) <= 2000);

create table if not exists public.favorite_listings (
  user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create index if not exists favorite_listings_user_idx on public.favorite_listings(user_id, created_at desc);

alter table public.favorite_listings enable row level security;

drop policy if exists "users manage own favorites" on public.favorite_listings;
create policy "users manage own favorites" on public.favorite_listings
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete on public.favorite_listings to service_role;
grant select, insert, update, delete on public.user_reports to service_role;

create or replace function public.farmer_update_order_status(
  p_order_id uuid,
  p_farmer_id uuid,
  p_action text
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  current_order public.orders%rowtype;
  item record;
  next_status text;
begin
  if not exists (select 1 from public.profiles where id = p_farmer_id and role = 'farmer') then
    raise exception 'Farmer permission required';
  end if;

  if p_action not in ('accept', 'reject', 'ship') then
    raise exception 'Unsupported farmer order action';
  end if;

  if not exists (
    select 1 from public.order_items
    where order_id = p_order_id and farmer_id = p_farmer_id
  ) then
    raise exception 'Order not found';
  end if;

  select * into current_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found';
  end if;

  if p_action = 'accept' then
    if current_order.status <> 'pending' then
      raise exception 'Only pending orders may be accepted';
    end if;
    next_status := 'confirmed';
  elsif p_action = 'reject' then
    if current_order.status <> 'pending' then
      raise exception 'Only pending orders may be rejected';
    end if;
    next_status := 'cancelled';
    for item in select listing_id, quantity_kg from public.order_items where order_id = p_order_id
    loop
      update public.listings
      set available_quantity_kg = available_quantity_kg + item.quantity_kg
      where id = item.listing_id;
    end loop;
  else
    if current_order.status not in ('confirmed', 'processing') then
      raise exception 'Only accepted orders may be marked shipped';
    end if;
    next_status := 'shipped';
  end if;

  update public.orders set status = next_status where id = p_order_id;
end;
$$;

revoke all on function public.farmer_update_order_status(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.farmer_update_order_status(uuid, uuid, text) to service_role;
