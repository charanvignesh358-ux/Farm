-- Test payment records and community posts.
-- This stores a method and amount only. Never store card numbers, CVV, PIN, or bank passwords.
-- Run after 20261230_004_requirement_interests.sql.

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete restrict,
  order_id uuid references public.orders(id) on delete set null,
  amount numeric(12,2) not null check (amount > 0 and amount <= 1000000),
  payment_method text not null check (payment_method in ('cash_on_delivery', 'upi', 'card', 'bank_transfer')),
  payment_status text not null check (payment_status in ('pending_collection', 'recorded')),
  created_at timestamptz not null default now()
);

create index if not exists payments_client_created_idx on public.payments(client_id, created_at desc);

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (char_length(body) between 2 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists community_posts_created_idx on public.community_posts(created_at desc);

create table if not exists public.community_likes (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);

create index if not exists community_comments_post_idx on public.community_comments(post_id, created_at);

alter table public.payments enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_likes enable row level security;
alter table public.community_comments enable row level security;

drop policy if exists "clients read own payments" on public.payments;
create policy "clients read own payments" on public.payments
  for select to authenticated using (client_id = auth.uid());

drop policy if exists "signed in users read posts" on public.community_posts;
create policy "signed in users read posts" on public.community_posts
  for select to authenticated using (true);

drop policy if exists "signed in users read likes" on public.community_likes;
create policy "signed in users read likes" on public.community_likes
  for select to authenticated using (true);

drop policy if exists "signed in users read comments" on public.community_comments;
create policy "signed in users read comments" on public.community_comments
  for select to authenticated using (true);

grant select, insert, update, delete on public.payments to service_role;
grant select, insert, update, delete on public.community_posts to service_role;
grant select, insert, update, delete on public.community_likes to service_role;
grant select, insert, update, delete on public.community_comments to service_role;
