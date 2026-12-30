-- FarmXT Supabase schema. Run once in the Supabase SQL editor or with the Supabase CLI.
-- This migration intentionally does not import the older MySQL dump: MySQL syntax and
-- authentication design are not compatible with PostgreSQL/Supabase Auth.

create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'client' check (role in ('farmer', 'client', 'bulk_buyer', 'admin')),
  full_name text not null default '',
  phone text,
  email text,
  village_or_city text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_full_name_length check (char_length(full_name) <= 100),
  constraint profiles_phone_format check (phone is null or phone ~ '^\\+[1-9][0-9]{7,14}$')
);

create unique index profiles_phone_unique on public.profiles(phone) where phone is not null;
create unique index profiles_email_unique on public.profiles(lower(email)) where email is not null;

create table public.farmer_profiles (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  government_proof_type text,
  government_proof_path text,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected')),
  updated_at timestamptz not null default now()
);

create table public.client_profiles (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  ration_card_type text check (ration_card_type in ('green', 'white')),
  ration_card_path text,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected')),
  updated_at timestamptz not null default now()
);

create table public.bulk_buyer_profiles (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  business_name text not null default '',
  owner_name text not null default '',
  location text,
  business_proof_type text,
  business_proof_path text,
  description text,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected')),
  updated_at timestamptz not null default now(),
  constraint bulk_buyer_description_length check (char_length(coalesce(description, '')) <= 2000)
);

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null references public.profiles(id) on delete restrict,
  product_name text not null,
  price_per_kg numeric(12,2) not null check (price_per_kg > 0 and price_per_kg <= 1000000),
  available_quantity_kg numeric(12,2) not null default 0 check (available_quantity_kg >= 0),
  produce_type text not null check (produce_type in ('organic', 'natural_farming', 'conventional')),
  image_path text,
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint listings_product_name_length check (char_length(product_name) between 1 and 100)
);

create index listings_farmer_created_idx on public.listings(farmer_id, created_at desc);
create index listings_active_created_idx on public.listings(is_active, created_at desc);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity unique,
  client_id uuid not null references public.profiles(id) on delete restrict,
  delivery_address text not null check (char_length(delivery_address) between 5 and 500),
  payment_method text not null check (payment_method in ('cash_on_delivery', 'upi', 'card', 'bank_transfer')),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled')),
  total_amount numeric(12,2) not null default 0 check (total_amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index orders_client_created_idx on public.orders(client_id, created_at desc);
create index orders_status_created_idx on public.orders(status, created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete restrict,
  farmer_id uuid not null references public.profiles(id) on delete restrict,
  product_name text not null,
  quantity_kg numeric(12,2) not null check (quantity_kg > 0),
  price_per_kg numeric(12,2) not null check (price_per_kg > 0),
  line_total numeric(12,2) generated always as (round(quantity_kg * price_per_kg, 2)) stored
);

create index order_items_order_idx on public.order_items(order_id);
create index order_items_farmer_idx on public.order_items(farmer_id);

create table public.bulk_requirements (
  id uuid primary key default gen_random_uuid(),
  bulk_buyer_id uuid not null references public.profiles(id) on delete restrict,
  crop_needed text not null check (char_length(crop_needed) between 1 and 100),
  quantity_text text not null check (char_length(quantity_text) between 1 and 50),
  delivery_location text not null check (char_length(delivery_location) between 1 and 150),
  delivery_date date not null,
  details text not null check (char_length(details) between 1 and 2000),
  status text not null default 'open' check (status in ('open', 'fulfilled', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index bulk_requirements_open_date_idx on public.bulk_requirements(status, delivery_date, created_at desc);

create table public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete restrict,
  reported_name text not null,
  reported_mobile text,
  reason text not null,
  description text,
  created_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger farmer_profiles_set_updated_at before update on public.farmer_profiles for each row execute function public.set_updated_at();
create trigger client_profiles_set_updated_at before update on public.client_profiles for each row execute function public.set_updated_at();
create trigger bulk_buyer_profiles_set_updated_at before update on public.bulk_buyer_profiles for each row execute function public.set_updated_at();
create trigger listings_set_updated_at before update on public.listings for each row execute function public.set_updated_at();
create trigger orders_set_updated_at before update on public.orders for each row execute function public.set_updated_at();
create trigger bulk_requirements_set_updated_at before update on public.bulk_requirements for each row execute function public.set_updated_at();

-- A self-selected phone sign-up can never create an administrator account.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  requested_role text := new.raw_user_meta_data ->> 'role';
begin
  insert into public.profiles (id, role, full_name, phone, email)
  values (
    new.id,
    case requested_role
      when 'farmer' then 'farmer'
      when 'bulk_buyer' then 'bulk_buyer'
      else 'client'
    end,
    coalesce(left(new.raw_user_meta_data ->> 'full_name', 100), ''),
    new.phone,
    new.email
  );
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Called only by the server after it has authenticated and authorized the caller.
-- The FOR UPDATE lock prevents two orders from spending the same inventory.
create or replace function public.create_order(
  p_client_id uuid,
  p_items jsonb,
  p_delivery_address text,
  p_payment_method text
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  item jsonb;
  locked_listing public.listings%rowtype;
  requested_quantity numeric(12,2);
  requested_listing_id uuid;
  new_order_id uuid;
  running_total numeric(12,2) := 0;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 25 then
    raise exception 'Order must contain between 1 and 25 items';
  end if;

  if char_length(trim(p_delivery_address)) < 5 or char_length(p_delivery_address) > 500 then
    raise exception 'Delivery address must contain 5 to 500 characters';
  end if;

  if p_payment_method not in ('cash_on_delivery', 'upi', 'card', 'bank_transfer') then
    raise exception 'Unsupported payment method';
  end if;

  insert into public.orders (client_id, delivery_address, payment_method)
  values (p_client_id, trim(p_delivery_address), p_payment_method)
  returning id into new_order_id;

  for item in select value from jsonb_array_elements(p_items)
  loop
    requested_listing_id := (item ->> 'listingId')::uuid;
    requested_quantity := round((item ->> 'quantityKg')::numeric, 2);
    if requested_quantity <= 0 or requested_quantity > 100000 then
      raise exception 'Invalid quantity';
    end if;

    select * into locked_listing
    from public.listings
    where id = requested_listing_id and is_active = true
    for update;

    if not found then
      raise exception 'Listing % is not available', requested_listing_id;
    end if;
    if locked_listing.available_quantity_kg < requested_quantity then
      raise exception 'Insufficient stock for %', locked_listing.product_name;
    end if;

    update public.listings
    set available_quantity_kg = available_quantity_kg - requested_quantity
    where id = locked_listing.id;

    insert into public.order_items (order_id, listing_id, farmer_id, product_name, quantity_kg, price_per_kg)
    values (new_order_id, locked_listing.id, locked_listing.farmer_id, locked_listing.product_name, requested_quantity, locked_listing.price_per_kg);

    running_total := running_total + round(requested_quantity * locked_listing.price_per_kg, 2);
  end loop;

  update public.orders set total_amount = running_total where id = new_order_id;
  return jsonb_build_object('id', new_order_id, 'totalAmount', running_total);
end;
$$;

create or replace function public.cancel_order(p_order_id uuid, p_client_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  current_order public.orders%rowtype;
  item record;
begin
  select * into current_order from public.orders where id = p_order_id for update;
  if not found or current_order.client_id <> p_client_id then
    raise exception 'Order not found';
  end if;
  if current_order.status <> 'pending' then
    raise exception 'Only pending orders may be cancelled';
  end if;

  for item in select listing_id, quantity_kg from public.order_items where order_id = p_order_id
  loop
    update public.listings set available_quantity_kg = available_quantity_kg + item.quantity_kg where id = item.listing_id;
  end loop;
  update public.orders set status = 'cancelled' where id = p_order_id;
end;
$$;

create or replace function public.update_order_status(p_order_id uuid, p_admin_id uuid, p_status text)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  current_status text;
begin
  if not exists (select 1 from public.profiles where id = p_admin_id and role = 'admin') then
    raise exception 'Administrator permission required';
  end if;
  if p_status not in ('confirmed', 'processing', 'shipped', 'delivered', 'cancelled') then
    raise exception 'Unsupported order status';
  end if;

  select status into current_status from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if current_status in ('delivered', 'cancelled') then raise exception 'Terminal order status cannot be changed'; end if;
  update public.orders set status = p_status where id = p_order_id;
end;
$$;

alter table public.profiles enable row level security;
alter table public.farmer_profiles enable row level security;
alter table public.client_profiles enable row level security;
alter table public.bulk_buyer_profiles enable row level security;
alter table public.listings enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.bulk_requirements enable row level security;
alter table public.user_reports enable row level security;

create policy "profiles are visible to their owner" on public.profiles for select to authenticated using (id = auth.uid());
-- Profile writes go through the API's service-role client. This prevents a browser
-- client from escalating its own role by changing the `role` column directly.
create policy "farmers manage own farmer profile" on public.farmer_profiles for all to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy "clients manage own client profile" on public.client_profiles for all to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy "buyers manage own buyer profile" on public.bulk_buyer_profiles for all to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());

create policy "active listings are public" on public.listings for select using (is_active = true or farmer_id = auth.uid());
create policy "farmers create listings" on public.listings for insert to authenticated with check (farmer_id = auth.uid() and exists (select 1 from public.profiles where id = auth.uid() and role = 'farmer'));
create policy "farmers update own listings" on public.listings for update to authenticated using (farmer_id = auth.uid()) with check (farmer_id = auth.uid());

create policy "clients read their orders" on public.orders for select to authenticated using (client_id = auth.uid());
create policy "farmers read orders containing their item" on public.orders for select to authenticated using (exists (select 1 from public.order_items i where i.order_id = orders.id and i.farmer_id = auth.uid()));
create policy "order participants read items" on public.order_items for select to authenticated using (farmer_id = auth.uid() or exists (select 1 from public.orders o where o.id = order_id and o.client_id = auth.uid()));

create policy "open requirements are visible" on public.bulk_requirements for select using (status = 'open' or bulk_buyer_id = auth.uid());
create policy "buyers create requirements" on public.bulk_requirements for insert to authenticated with check (bulk_buyer_id = auth.uid() and exists (select 1 from public.profiles where id = auth.uid() and role = 'bulk_buyer'));
create policy "buyers update own requirements" on public.bulk_requirements for update to authenticated using (bulk_buyer_id = auth.uid()) with check (bulk_buyer_id = auth.uid());
create policy "users create reports" on public.user_reports for insert to authenticated with check (reporter_id = auth.uid());
create policy "users read own reports" on public.user_reports for select to authenticated using (reporter_id = auth.uid());

-- The API authenticates every privileged request with a server-only secret.
-- Tables created from the SQL editor do not automatically grant this database
-- role access, so make that access explicit while keeping anon/authenticated
-- permissions constrained by the policies above.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('listing-images', 'listing-images', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('farm-documents', 'farm-documents', false, 2097152, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "users upload only to their folder" on storage.objects for insert to authenticated with check (
  bucket_id in ('listing-images', 'farm-documents') and (storage.foldername(name))[1] = auth.uid()::text
);
create policy "users update their own uploads" on storage.objects for update to authenticated using (
  bucket_id in ('listing-images', 'farm-documents') and owner_id = auth.uid()::text
);
create policy "users delete their own uploads" on storage.objects for delete to authenticated using (
  bucket_id in ('listing-images', 'farm-documents') and owner_id = auth.uid()::text
);

revoke all on function public.create_order(uuid, jsonb, text, text) from public, anon, authenticated;
revoke all on function public.cancel_order(uuid, uuid) from public, anon, authenticated;
revoke all on function public.update_order_status(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.create_order(uuid, jsonb, text, text) to service_role;
grant execute on function public.cancel_order(uuid, uuid) to service_role;
grant execute on function public.update_order_status(uuid, uuid, text) to service_role;
