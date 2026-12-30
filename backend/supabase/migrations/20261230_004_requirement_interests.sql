-- Farmer responses to bulk-buyer requirements.
-- Run after 20261230_003_remaining_features.sql.

create table if not exists public.requirement_interests (
  id uuid primary key default gen_random_uuid(),
  requirement_id uuid not null references public.bulk_requirements(id) on delete cascade,
  farmer_id uuid not null references public.profiles(id) on delete restrict,
  message text not null check (char_length(message) between 1 and 500),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (requirement_id, farmer_id)
);

create index if not exists requirement_interests_farmer_idx
  on public.requirement_interests(farmer_id, created_at desc);

drop trigger if exists requirement_interests_set_updated_at on public.requirement_interests;
create trigger requirement_interests_set_updated_at
  before update on public.requirement_interests
  for each row execute function public.set_updated_at();

alter table public.requirement_interests enable row level security;

drop policy if exists "participants read requirement interests" on public.requirement_interests;
create policy "participants read requirement interests" on public.requirement_interests
  for select to authenticated
  using (
    farmer_id = auth.uid()
    or exists (
      select 1 from public.bulk_requirements requirement
      where requirement.id = requirement_id and requirement.bulk_buyer_id = auth.uid()
    )
  );

grant select, insert, update, delete on public.requirement_interests to service_role;
