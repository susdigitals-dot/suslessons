-- পেমেন্টের পর ইমেইলে নিজে থেকে পাঠানো (mail-send function)। SQL Editor-এ একবার চালাও (আবার চালালেও ক্ষতি নেই)।
alter table public.orders add column if not exists mail_to text not null default '';       -- ক্রেতার দেওয়া ইমেইল
alter table public.orders add column if not exists mail_status text not null default '';   -- '' / sending / sent / delivered / failed
alter table public.orders add column if not exists mail_id text not null default '';       -- Resend-এর email id
alter table public.orders add column if not exists mail_error text not null default '';
alter table public.orders add column if not exists mail_at timestamptz;
create index if not exists orders_mail_id_idx on public.orders (mail_id) where mail_id <> '';
