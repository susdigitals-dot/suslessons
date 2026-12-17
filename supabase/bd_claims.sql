-- শুধু BD টাকার খাতার অংশ (schema.sql-এর শেষেও আছে)। SQL Editor-এ চালাও।
-- ── বাংলাদেশ থেকে টাকার খাতা (takar-khata-bd.html) ───────────────────────────
-- YouTube-এ subscribe + like + comment-এর ৩টে স্ক্রিনশট আর WhatsApp নম্বর জমা পড়ে।
-- যে কেউ জমা দিতে পারে, দেখা / রিভিউ শুধু admin (admin → 🇧🇩 BD খাতা)
create table if not exists public.bd_claims (
  id bigint generated always as identity primary key,
  yt_name text not null check (length(yt_name) between 1 and 120),      -- YouTube-এ যে নামে কমেন্ট করেছে
  whatsapp text not null check (whatsapp ~ '^\+?[0-9]{8,15}$'),
  comment text not null default '' check (length(comment) <= 1000),     -- কী কমেন্ট লিখেছে
  shots text[] not null default '{}',                                   -- claims bucket-এর ৩টে ফাইলের path
  tz text not null default '' check (length(tz) <= 60),
  status text not null default 'new' check (status in ('new', 'sent', 'rejected')),
  note text not null default '' check (length(note) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists bd_claims_time_idx on public.bd_claims (created_at desc);
alter table public.bd_claims enable row level security;
drop policy if exists "bd_claims anyone insert" on public.bd_claims;
create policy "bd_claims anyone insert" on public.bd_claims for insert to anon, authenticated
  with check (status = 'new' and note = '' and cardinality(shots) = 3);
drop policy if exists "bd_claims admin all" on public.bd_claims;
create policy "bd_claims admin all" on public.bd_claims for all using (public.is_admin()) with check (public.is_admin());

-- স্ক্রিনশটের private bucket: যে কেউ ছবি তুলতে পারে (৫ MB পর্যন্ত, শুধু ছবি), দেখতে / মুছতে পারে শুধু admin
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('claims', 'claims', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];
drop policy if exists "claims anyone upload" on storage.objects;
create policy "claims anyone upload" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'claims' and (storage.foldername(name))[1] = 'bd');
drop policy if exists "claims admin read" on storage.objects;
create policy "claims admin read" on storage.objects for select using (bucket_id = 'claims' and public.is_admin());
drop policy if exists "claims admin delete" on storage.objects;
create policy "claims admin delete" on storage.objects for delete using (bucket_id = 'claims' and public.is_admin());
