// বাড়ির প্ল্যানের ইনভয়েস: canvas-এ আঁকে (ব্রাউজারই বাংলা যুক্তাক্ষর ঠিক করে), তারপর সেই ছবি থেকে A4 PDF।
// o = shop function-এর info (service): { invoice_no, order_id, payment_id, method, paid_at, amount, base, addons: [{name, price}], form }
// biz = settings → site → business { name, owner, city, email }
import { LET, bn, fit, fromText, px, sides } from "./plot.js?v=202612241122";

const W = 1240, H = 1754, M = 84, S = 1.5; // A4, আঁকার মাপ; S = ধার তীক্ষ্ণ রাখতে
const INK = "#1F2E38", SOFT = "#55646D", LINE = "#CBD4D4", BRICK = "#AF3A23", GREEN = "#1F7A50";
const rs = (n) => "₹" + Number(n).toLocaleString("en-IN");
const day = (t) => new Date(t).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const METHOD = { upi: "UPI", card: "Card", netbanking: "Net Banking", wallet: "Wallet" };

export async function invoicePages(o, biz = {}) {
  await Promise.all([400, 600, 700, 800].map((w) => document.fonts.load(`${w} 24px "Anek Bangla"`, "বাংলা ₹ A1"))).catch(() => {});
  const logo = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = "assets/brand/avatar.jpg"; });
  const pages = [];
  let c, y;
  const font = (size, w = 400) => (c.font = `${w} ${size}px "Anek Bangla", sans-serif`);
  const text = (t, x, yy, { size = 24, w = 400, color = INK, align = "left" } = {}) => { font(size, w); c.fillStyle = color; c.textAlign = align; c.fillText(t, x, yy); };
  const rule = (yy, color = LINE, h = 2) => { c.fillStyle = color; c.fillRect(M, yy, W - 2 * M, h); };
  const wrap = (t, width, size, w = 400) => {
    font(size, w);
    const out = [];
    for (const para of String(t).split("\n")) {
      let line = "";
      for (let word of para.split(/\s+/)) {
        while (c.measureText(word).width > width) { // ফাঁক ছাড়া লম্বা লেখা
          let n = word.length; while (n > 1 && c.measureText(word.slice(0, n)).width > width) n--;
          if (line) { out.push(line); line = ""; }
          out.push(word.slice(0, n)); word = word.slice(n);
        }
        const next = line ? line + " " + word : word;
        if (c.measureText(next).width > width) { out.push(line); line = word; } else line = next;
      }
      if (line) out.push(line);
    }
    return out;
  };
  const page = () => {
    const cv = document.createElement("canvas");
    cv.width = W * S; cv.height = H * S;
    c = cv.getContext("2d");
    c.scale(S, S); c.textBaseline = "alphabetic";
    c.fillStyle = "#fff"; c.fillRect(0, 0, W, H);
    pages.push(cv);
    y = M;
  };
  const room = (h) => { if (y + h > H - 110) { page(); text(`Invoice ${o.invoice_no}`, M, y + 10, { size: 22, color: SOFT }); y += 50; } };

  // ── মাথা
  page();
  c.fillStyle = "#CFE2E4"; c.fillRect(0, 0, W, 210); c.fillStyle = "#6E9150"; c.fillRect(0, 210, W, 8);
  if (logo) { c.save(); c.beginPath(); c.arc(M + 44, 105, 44, 0, 7); c.clip(); c.drawImage(logo, M, 61, 88, 88); c.restore(); }
  text(biz.name || "sus.lessons", M + 112, 98, { size: 40, w: 800 });
  text([biz.owner, biz.city].filter(Boolean).join(", "), M + 112, 134, { size: 21, color: SOFT });
  text([biz.email, "suslessons.in"].filter(Boolean).join("  ·  "), M + 112, 164, { size: 21, color: SOFT });
  text("INVOICE", W - M, 104, { size: 54, w: 800, align: "right" });
  text(o.invoice_no, W - M, 144, { size: 25, w: 600, align: "right" });

  // ── কার জন্য, কবে
  const d = o.form || {};
  text("যার জন্য", M, 278, { size: 21, color: SOFT });
  text(d["নাম"] || "", M, 316, { size: 32, w: 700 });
  text(`WhatsApp ${d["WhatsApp"] || ""}`, M, 350, { size: 24 });
  y = 384;
  wrap(d["জায়গা"] || "", 500, 24).forEach((l) => { text(l, M, y); y += 32; });
  [["তারিখ", day(o.paid_at)], ["Payment ID", o.payment_id], ["Order ID", o.order_id], ["মাধ্যম", `Razorpay${METHOD[o.method] ? ", " + METHOD[o.method] : ""}`]].forEach(([k, v], i) => {
    text(k, 680, 282 + i * 36, { size: 21, color: SOFT });
    text(v || "", W - M, 282 + i * 36, { size: 22, w: 600, align: "right" });
  });
  y = Math.max(y, 420) + 20;

  // ── হিসেব
  c.fillStyle = INK; c.fillRect(M, y, W - 2 * M, 50);
  text("কী কী নিয়েছ", M + 20, y + 34, { w: 700, color: "#fff" }); text("দাম", W - M - 20, y + 34, { w: 700, color: "#fff", align: "right" });
  y += 50;
  const FLOOR = { 1: "একতলা", 2: "দোতলা", 3: "তিনতলা", 4: "চারতলা" };
  [[`স্ট্রাকচারাল ড্রয়িং আর প্ল্যান, ${FLOOR[d["এখন কত তলা"]] || ""}`, o.base], ...(o.addons || []).map((a) => [a.name, a.price])].forEach(([n, p]) => {
    text(n, M + 20, y + 33); text(rs(p), W - M - 20, y + 33, { w: 600, align: "right" });
    y += 48; rule(y);
  });
  text("মোট", M + 20, y + 52, { size: 34, w: 800 }); text(rs(o.amount), W - M - 20, y + 52, { size: 38, w: 800, align: "right" });
  c.save(); c.translate(W / 2, y + 42); c.rotate(-0.06); c.strokeStyle = GREEN; c.lineWidth = 4; c.strokeRect(-86, -29, 172, 56); c.restore();
  c.save(); c.translate(W / 2, y + 42); c.rotate(-0.06); text("PAID ✓", 0, 10, { size: 32, w: 800, color: GREEN, align: "center" }); c.restore();
  y += 84; rule(y, INK, 3); y += 54;

  // ── জমি আর বাড়ি
  text("তোমার জমি আর বাড়ি", M, y, { size: 30, w: 800 }); y += 22;
  const P = fromText(d["জমির নকশা"]), good = P.length > 2 && P.length <= LET.length && P.every((p) => p.length === 2 && p.every(Number.isFinite));
  const top = y, box = 380;
  let side = 0;
  if (good) {
    side = box + 40;
    const k = box / 400, v = fit(P, 300), Q = P.map((p) => px(v, p).map((n) => n * k));
    c.save(); c.translate(M, top); c.fillStyle = "#E6EDDC"; c.fillRect(0, 0, box, box);
    c.beginPath(); Q.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.closePath(); c.fillStyle = "#FAF8EF"; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke();
    const L = sides(P), mx = Q.reduce((s, q) => s + q[0], 0) / Q.length, my = Q.reduce((s, q) => s + q[1], 0) / Q.length;
    Q.forEach((a, i) => {
      const b = Q[(i + 1) % Q.length], ex = (a[0] + b[0]) / 2, ey = (a[1] + b[1]) / 2, dd = Math.hypot(mx - ex, my - ey) || 1;
      let r = Math.atan2(b[1] - a[1], b[0] - a[0]); if (r > Math.PI / 2) r -= Math.PI; if (r <= -Math.PI / 2) r += Math.PI;
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 50) return;
      c.save(); c.translate(ex + ((mx - ex) / dd) * 17, ey + ((my - ey) / dd) * 17); c.rotate(r); text(`${bn(Math.round(L[i]))} ফুট`, 0, 6, { size: 17, w: 700, color: BRICK, align: "center" }); c.restore();
    });
    Q.forEach((q, i) => { c.fillStyle = INK; c.beginPath(); c.arc(...q, 13, 0, 7); c.fill(); text(LET[i], q[0], q[1] + 6, { size: 17, w: 700, color: "#fff", align: "center" }); });
    c.fillStyle = BRICK; c.beginPath(); c.moveTo(26, 10); c.lineTo(34, 28); c.lineTo(18, 28); c.fill(); text("উত্তর", 26, 48, { size: 17, w: 700, align: "center" });
    c.restore();
  }
  // উত্তরগুলো: ছবির পাশে, জায়গা ফুরোলে নিচে পুরো চওড়ায়
  y = top + 4;
  Object.entries(d).filter(([k]) => !["নাম", "WhatsApp", "জায়গা", "জমির নকশা"].includes(k)).forEach(([k, v]) => {
    const beside = () => pages.length === 1 && side && y < top + box;
    let x = beside() ? M + side : M;
    let lines = wrap(v, W - M - x - 190, 22, 600);
    if (y + lines.length * 29 + 10 > H - 110) { room(lines.length * 29 + 10); x = M; lines = wrap(v, W - M - x - 190, 22, 600); }
    text(k, x, y + 24, { size: 21, color: SOFT });
    lines.forEach((l, i) => text(l, x + 190, y + 24 + i * 29, { size: 22, w: 600 }));
    y += lines.length * 29 + 9;
  });
  if (pages.length === 1 && side) y = Math.max(y, top + box);
  y += 26;

  // ── কথা দেওয়া আছে
  room(190);
  c.fillStyle = "#EAF5EE"; c.fillRect(M, y, W - 2 * M, 158);
  [(d["জমির মাপ"] ? "জমির মাপ পাওয়ার " : "") + "২৪ ঘণ্টার মধ্যে সব প্ল্যান PDF হয়ে WhatsApp-এ যাবে।", "পছন্দ না হলে বা সমস্যা থাকলে ২ বার পর্যন্ত বদল ফ্রি।", "মাটি পরীক্ষা, সাইটে গিয়ে দেখা আর পঞ্চায়েত/পৌরসভার অনুমোদন এই দামে নেই।"].forEach((t, i) => {
    text(i < 2 ? "✓" : "•", M + 22, y + 42 + i * 42, { w: 800, color: GREEN }); text(t, M + 56, y + 42 + i * 42, { size: 23, w: i < 2 ? 600 : 400 });
  });

  pages.forEach((cv, i) => {
    c = cv.getContext("2d");
    rule(H - 84);
    text(`কম্পিউটারে তৈরি ইনভয়েস, সই লাগে না। সাহায্য: WhatsApp +91 8016215407`, M, H - 48, { size: 19, color: SOFT });
    text(`${i + 1} / ${pages.length}`, W - M, H - 48, { size: 19, color: SOFT, align: "right" });
  });
  return pages;
}

// কয়েকটা ছবি থেকে A4 PDF (আলাদা লাইব্রেরি ছাড়া)
export async function toPdf(pages) {
  const enc = new TextEncoder(), parts = [], at = [];
  let len = 0;
  const add = (x) => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, s) => { at[n] = len; add(`${n} 0 obj\n${s}\nendobj\n`); };
  add("%PDF-1.4\n%\u00e2\u00e3\n");
  obj(1, "<</Type/Catalog/Pages 2 0 R>>");
  obj(2, `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ")}]>>`);
  for (const [i, cv] of pages.entries()) {
    const n = 3 + i * 3, draw = "q 595.28 0 0 841.89 0 0 cm /I Do Q";
    const jpg = new Uint8Array(await (await new Promise((ok) => cv.toBlob(ok, "image/jpeg", 0.9))).arrayBuffer());
    obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I ${n + 2} 0 R>>>>/Contents ${n + 1} 0 R>>`);
    obj(n + 1, `<</Length ${draw.length}>>\nstream\n${draw}\nendstream`);
    at[n + 2] = len;
    add(`${n + 2} 0 obj\n<</Type/XObject/Subtype/Image/Width ${cv.width}/Height ${cv.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n`);
    add(jpg); add("\nendstream\nendobj\n");
  }
  const x = len;
  add(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<</Size ${at.length}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
}
