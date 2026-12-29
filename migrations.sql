-- Xclusive Store pre-booking migration. Run in Supabase SQL Editor after reviewing existing schemas.
-- Non-destructive: creates new tables and indexes; does not drop or reset legacy tables.
create table if not exists public.bookings (
 id uuid primary key default gen_random_uuid(),
 customer_id uuid not null references auth.users(id) on delete restrict,
 customer_name text not null check (char_length(customer_name) between 1 and 100),
 customer_phone text not null check (char_length(customer_phone) between 8 and 20),
 pickup_date date,
 pickup_notes text check (char_length(coalesce(pickup_notes,'')) <= 500),
 status text not null default 'New' check (status in ('New','Confirmed','Ready for Pickup','Completed','Cancelled')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.booking_items (
 id uuid primary key default gen_random_uuid(),
 booking_id uuid not null references public.bookings(id) on delete cascade,
 product_id uuid references public.products(id) on delete set null,
 product_name text not null,
 unit_price numeric(12,2) not null check (unit_price >= 0),
 quantity integer not null check (quantity between 1 and 99),
 created_at timestamptz not null default now()
);
create index if not exists bookings_customer_created_idx on public.bookings(customer_id, created_at desc);
create index if not exists bookings_status_created_idx on public.bookings(status, created_at desc);
create index if not exists booking_items_booking_idx on public.booking_items(booking_id);
alter table public.bookings enable row level security;
alter table public.booking_items enable row level security;
-- Admin identity is granted by trusted SQL/admin operator, never by client-side signup.
create table if not exists public.admin_users (
 user_id uuid primary key references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;
-- SECURITY DEFINER helper avoids recursive RLS lookup. Fixed search_path is intentional.
create or replace function public.is_store_admin()
returns boolean language sql stable security definer set search_path = public, auth
as $$ select exists(select 1 from public.admin_users where user_id = auth.uid()); $$;
revoke all on function public.is_store_admin() from public;
grant execute on function public.is_store_admin() to authenticated;
drop policy if exists "booking customer read own or admin" on public.bookings;
create policy "booking customer read own or admin" on public.bookings for select to authenticated using (customer_id = auth.uid() or public.is_store_admin());
drop policy if exists "customer create own booking" on public.bookings;
create policy "customer create own booking" on public.bookings for insert to authenticated with check (customer_id = auth.uid() and status = 'New');
drop policy if exists "admin update bookings" on public.bookings;
create policy "admin update bookings" on public.bookings for update to authenticated using (public.is_store_admin()) with check (public.is_store_admin());
drop policy if exists "customer read own booking items" on public.booking_items;
create policy "customer read own booking items" on public.booking_items for select to authenticated using (exists(select 1 from public.bookings b where b.id=booking_id and (b.customer_id=auth.uid() or public.is_store_admin())));
drop policy if exists "customer add own booking items" on public.booking_items;
create policy "customer add own booking items" on public.booking_items for insert to authenticated with check (exists(select 1 from public.bookings b where b.id=booking_id and b.customer_id=auth.uid() and b.status='New'));
drop policy if exists "admin manage booking items" on public.booking_items;
create policy "admin manage booking items" on public.booking_items for all to authenticated using (public.is_store_admin()) with check (public.is_store_admin());
drop policy if exists "admin read admins" on public.admin_users;
create policy "admin read admins" on public.admin_users for select to authenticated using (user_id=auth.uid() or public.is_store_admin());
-- Admin provisioning: run manually in SQL editor after creating the intended auth user:
-- insert into public.admin_users(user_id) values ('AUTH-USER-UUID-HERE');
-- Product/category policies depend on the existing schema. Audit current policies before adding.
