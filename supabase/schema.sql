-- Run once in the Supabase SQL Editor for the dedicated Smart Farmer AI project.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  role text not null default 'farmer' check (role in ('farmer', 'expert', 'factory', 'admin'))
);

create or replace function public.create_profile()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(new.email, '@', 1)));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users for each row execute function public.create_profile();

-- Existing signups are included if this script is applied after accounts were created.
insert into public.profiles (id, name)
select id, coalesce(nullif(raw_user_meta_data ->> 'name', ''), split_part(email, '@', 1))
from auth.users on conflict (id) do nothing;

create or replace function public.current_app_role()
returns text language sql stable security definer set search_path = ''
as $$ select role from public.profiles where id = (select auth.uid()) $$;

revoke all on function public.create_profile() from public, anon, authenticated;
revoke all on function public.current_app_role() from public, anon;
grant execute on function public.current_app_role() to authenticated;

create table if not exists public.consultations (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null references public.profiles(id),
  crop text not null check (length(trim(crop)) between 1 and 60),
  issue text not null check (length(trim(issue)) between 1 and 500),
  photo text check (photo is null or (photo like 'data:image/%;base64,%' and octet_length(photo) <= 1100000)),
  reply text check (reply is null or length(trim(reply)) between 1 and 1000),
  status text not null default 'open' check (status in ('open', 'answered')),
  created_at timestamptz not null default now()
);

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null references public.profiles(id),
  crop text not null check (length(trim(crop)) between 1 and 60),
  quantity numeric(12,2) not null check (quantity > 0),
  price numeric(12,2) not null check (price > 0),
  buyer_id uuid references public.profiles(id),
  status text not null default 'available' check (status in ('available', 'ordered', 'completed')),
  created_at timestamptz not null default now()
);

create index if not exists consultations_farmer_idx on public.consultations(farmer_id);
create index if not exists listings_farmer_idx on public.listings(farmer_id);
create index if not exists listings_buyer_idx on public.listings(buyer_id);

alter table public.profiles enable row level security;
alter table public.consultations enable row level security;
alter table public.listings enable row level security;

grant usage on schema public to authenticated;
revoke all on public.profiles, public.consultations, public.listings from anon, authenticated;
grant select on public.profiles to authenticated;
grant select on public.consultations, public.listings to authenticated;
grant insert (farmer_id, crop, issue, photo) on public.consultations to authenticated;
grant insert (farmer_id, crop, quantity, price) on public.listings to authenticated;
grant update (reply, status) on public.consultations to authenticated;
grant update (buyer_id, status) on public.listings to authenticated;

create policy "read own profile" on public.profiles for select to authenticated
using (id = (select auth.uid()));

create policy "read consultations by role" on public.consultations for select to authenticated
using (farmer_id = (select auth.uid()) or (select public.current_app_role()) in ('expert', 'admin'));
create policy "farmers create consultations" on public.consultations for insert to authenticated
with check (farmer_id = (select auth.uid()) and (select public.current_app_role()) = 'farmer' and status = 'open' and reply is null);
create policy "experts answer consultations" on public.consultations for update to authenticated
using ((select public.current_app_role()) = 'expert' and status = 'open')
with check ((select public.current_app_role()) = 'expert' and status = 'answered' and reply is not null);

create policy "read listings" on public.listings for select to authenticated using (true);
create policy "farmers create listings" on public.listings for insert to authenticated
with check (farmer_id = (select auth.uid()) and (select public.current_app_role()) = 'farmer' and status = 'available' and buyer_id is null);
create policy "factories progress orders" on public.listings for update to authenticated
using ((select public.current_app_role()) = 'factory' and (status = 'available' or (status = 'ordered' and buyer_id = (select auth.uid()))))
with check ((select public.current_app_role()) = 'factory' and buyer_id = (select auth.uid()) and status in ('ordered', 'completed'));

create or replace function public.check_listing_transition()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if (old.status = 'available' and new.status = 'ordered' and old.buyer_id is null and new.buyer_id is not null)
    or (old.status = 'ordered' and new.status = 'completed' and new.buyer_id = old.buyer_id) then
    return new;
  end if;
  raise exception 'Invalid order transition';
end;
$$;
drop trigger if exists check_listing_transition on public.listings;
create trigger check_listing_transition before update on public.listings
for each row execute function public.check_listing_transition();
revoke all on function public.check_listing_transition() from public, anon, authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'consultations') then
    alter publication supabase_realtime add table public.consultations;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'listings') then
    alter publication supabase_realtime add table public.listings;
  end if;
end;
$$;
