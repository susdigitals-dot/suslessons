-- BD টাকার খাতা: ১৫ মিনিটের নিয়ম (takar-khata-bd.html)। SQL Editor-এ একবার চালাও (আবার চালালেও ক্ষতি নেই)।
-- "YouTube-এ খুলুন" চাপলে bd_starts-এ একটা সারি হয়, সময়টা সার্ভারের ঘড়ি দেয় (ফোনের ঘড়ি বদলে ঠকানো যায় না)।
-- bd_claims-এ জমা পড়লে trigger দেখে: সেই start আছে কি না, আর অন্তত ১৫ মিনিট পেরিয়েছে কি না। না হলে জমা বাতিল।
create table if not exists public.bd_starts (
  id uuid primary key,
  started_at timestamptz not null default now()
);
alter table public.bd_starts enable row level security;
drop policy if exists "bd_starts anyone insert" on public.bd_starts;
create policy "bd_starts anyone insert" on public.bd_starts for insert to anon, authenticated with check (true);
drop policy if exists "bd_starts admin all" on public.bd_starts;
create policy "bd_starts admin all" on public.bd_starts for all using (public.is_admin()) with check (public.is_admin());

create or replace function public.bd_starts_now() returns trigger language plpgsql as $$
begin new.started_at := now(); return new; end $$;
drop trigger if exists bd_starts_now on public.bd_starts;
create trigger bd_starts_now before insert on public.bd_starts for each row execute function public.bd_starts_now();

alter table public.bd_claims add column if not exists start_id uuid unique;
alter table public.bd_claims add column if not exists watch_secs int;

create or replace function public.bd_claims_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare s timestamptz;
begin
  select started_at into s from public.bd_starts where id = new.start_id;
  if s is null then raise exception 'bd_no_start'; end if;
  if now() - s < interval '15 minutes' then raise exception 'bd_too_early'; end if;
  new.watch_secs := extract(epoch from now() - s)::int;
  return new;
end $$;
drop trigger if exists bd_claims_check on public.bd_claims;
create trigger bd_claims_check before insert on public.bd_claims for each row execute function public.bd_claims_check();
