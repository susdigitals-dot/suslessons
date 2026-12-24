-- BD টাকার খাতা (YouTube স্ক্রিনশট → Gmail) বন্ধ, 24 Dec 2026। SQL Editor-এ একবার চালাও।
-- বাইরে থেকে আর কেউ জমা দিতে বা স্ক্রিনশট তুলতে পারবে না। পুরোনো জমা মোছে না, admin-এ দেখা যাবে।
drop policy if exists "bd_claims anyone insert" on public.bd_claims;
drop policy if exists "bd_starts anyone insert" on public.bd_starts;
drop policy if exists "claims anyone upload" on storage.objects;
