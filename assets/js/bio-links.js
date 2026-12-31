// suslessons.in/bio — লিংকের তালিকা। আসল তালিকা থাকে Supabase settings টেবিলের "bio" সারিতে
// (admin → 🔗 Bio লিংক)। সেখানে এখনো কিছু সেভ না হলে, বা আনা না গেলে, নিচেরটা দেখায়।
export const COLORS = { lal: "লাল", merun: "মেরুন", akash: "আকাশি", holud: "হলুদ", sobuj: "সবুজ", neel: "নীল" };

export const DEFAULT_BIO = {
  links: [
    { title: "টাকার খাতা চাই", sub: "যার যেমন কাজ, তার জন্য টাকার ৮টা বই", url: "/takar-khata", img: "assets/img/bio/khata.webp", color: "lal", big: true, on: true, india: false },
    { title: "টাকার হাতেখড়ি চাই", sub: "ছোটদের টাকা চেনার ছ’টা খেলা, ছাপিয়ে নাও", url: "/takar-hatekhori", img: "assets/img/bio/hatekhori.webp", color: "neel", big: true, on: true, india: true },
    { title: "কৌটো ভরা সংসার চাই", sub: "অল্প রোজগারেও খাওয়া, অসুখ আর জমানো", url: "/kouto-bhora-songsar", img: "assets/img/bio/kouto.webp", color: "merun", big: true, on: true, india: true },
    { title: "৩৬-এ ছক্কা চাই", sub: "৩০টা তৈরি ফর্ম আর ৩৬টা স্টিকার", url: "/chhokka-36", img: "assets/img/bio/chhokka.webp", color: "holud", big: true, on: true, india: true },
    { title: "দুজনের খাতা চাই", sub: "বিয়ের আগে চেনো, বিয়ের পরে ভালো থাকো", url: "/dujoner-khata", img: "assets/img/dujoner/g_dui2.webp", color: "sobuj", big: true, on: true, india: false },
    { title: "বাড়ির প্ল্যান চাই", sub: "শুধু তোমার জমির মাপে আঁকা প্ল্যান", url: "/barir-plan", img: "assets/img/bio/bari.webp", color: "akash", big: true, on: true, india: true },
    { title: "থালার হিসেব চাই", sub: "ভাত না ছেড়ে ৩০ দিনে ওজন কমাও বা বাড়াও", url: "/thalar-hisab", img: "assets/img/bio/thala.svg", color: "merun", big: true, on: true, india: false },
    { title: "sus.lessons হোমপেজ", sub: "গল্প, বই আর ফ্রি e-Book", url: "/", img: "", color: "merun", big: false, on: true, india: false },
  ],
};

// অ্যাডমিনে যা-ই লেখা হোক, ঠিকঠাক লিংক বানাও; না হলে ""
export function cleanUrl(u = "") {
  u = String(u).trim();
  if (!u || /\s/.test(u) || u.startsWith("//")) return "";
  if (/^https?:\/\/[^/]+/i.test(u)) return u;
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return "";
  if (u.startsWith("/")) return u;
  // youtube.com/… → https://youtube.com/… ; takar-khata বা books.html → সাইটের নিজের পাতা
  const first = u.split(/[/?#]/)[0];
  return /\.[a-z]{2,}$/i.test(first) && !/\.html$/i.test(first) ? "https://" + u : "/" + u;
}
