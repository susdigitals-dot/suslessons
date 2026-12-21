-- BD টাকার খাতা: WhatsApp-এর বদলে Gmail (21 Dec 2026)। SQL Editor-এ একবার চালাও (আবার চালালেও ক্ষতি নেই)।
-- নতুন জমায় email থাকে, whatsapp খালি। পুরোনো জমাগুলোর whatsapp যেমন ছিল থাকে।
alter table public.bd_claims add column if not exists email text;
alter table public.bd_claims alter column whatsapp drop not null;
alter table public.bd_claims drop constraint if exists bd_claims_email_check;
alter table public.bd_claims add constraint bd_claims_email_check
  check (email is null or (length(email) <= 120 and email ~* '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$'));
alter table public.bd_claims drop constraint if exists bd_claims_contact_check;
alter table public.bd_claims add constraint bd_claims_contact_check check (email is not null or whatsapp is not null);
