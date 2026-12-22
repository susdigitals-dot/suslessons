// জমির আকার: হিসেব আর ছবি (barir-plan.js আর admin দুজনেই ব্যবহার করে)।
// বিন্দু [x, y] ফুটে; x বাড়ে পুবে, y বাড়ে দক্ষিণে। ছবিতে ওপর = উত্তর।
export const LET = ["ক", "খ", "গ", "ঘ", "ঙ", "চ", "ছ", "জ", "ঝ", "ঞ"];
export const bn = (n) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);
const DIR8 = ["উত্তর", "উত্তর-পুব", "পুব", "দক্ষিণ-পুব", "দক্ষিণ", "দক্ষিণ-পশ্চিম", "পশ্চিম", "উত্তর-পশ্চিম"];

const signed = (P) => P.reduce((s, [x, y], i) => { const [a, b] = P[(i + 1) % P.length]; return s + x * b - a * y; }, 0) / 2;
export const area = (P) => Math.abs(signed(P));
export const clockwise = (P) => (signed(P) < 0 ? [...P].reverse() : P);
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export const sides = (P) => P.map((p, i) => dist(p, P[(i + 1) % P.length]));

// পাশটা জমির কোন দিকে পড়ে (বাইরের দিকের মুখ)
export function normal(P, i) {
  const a = P[i], b = P[(i + 1) % P.length], d = dist(a, b) || 1, s = signed(P) < 0 ? -1 : 1;
  return [(s * (b[1] - a[1])) / d, (-s * (b[0] - a[0])) / d];
}
export function sideDir(P, i) {
  const [x, y] = normal(P, i);
  return DIR8[(Math.round(Math.atan2(x, -y) / (Math.PI / 4)) + 8) % 8];
}

const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const cross = (a, b, c, d) => turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;
export function tangled(P) {
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++)
    if (cross(P[i], P[(i + 1) % P.length], P[j], P[(j + 1) % P.length])) return true;
  return false;
}

// মাপ লিখলে আকার মেলানো: আঁকা আকারটার কাছাকাছি থেকে প্রতিটা পাশকে লেখা মাপে আনে।
// মাপগুলো জোড়া না লাগলে (একটা পাশ বাকিগুলোর যোগফলের চেয়ে বড়) ok = false
export function solve(shape, want) {
  const n = shape.length, k = want.reduce((a, b) => a + b, 0) / sides(shape).reduce((a, b) => a + b, 0);
  let P = shape.map(([x, y]) => [x * k, y * k]);
  for (let it = 0; it < 1500; it++) {
    const M = P.map(() => [0, 0]);
    let worst = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, d = dist(P[i], P[j]) || 1e-6, e = (d - want[i]) / d / 4;
      worst = Math.max(worst, Math.abs(d - want[i]) / want[i]);
      const mx = (P[j][0] - P[i][0]) * e, my = (P[j][1] - P[i][1]) * e;
      M[i][0] += mx; M[i][1] += my; M[j][0] -= mx; M[j][1] -= my;
    }
    if (worst < 0.00005) break;
    P = P.map((p, i) => [p[0] + M[i][0], p[1] + M[i][1]]);
  }
  const ok = sides(P).every((d, i) => Math.abs(d - want[i]) / want[i] < 0.02);
  return { P, ok };
}

export const toText = (P) => {
  const x0 = Math.min(...P.map((p) => p[0])), y0 = Math.min(...P.map((p) => p[1]));
  return P.map(([x, y]) => `${(x - x0).toFixed(1)},${(y - y0).toFixed(1)}`).join(" ");
};
export const fromText = (t) => String(t || "").trim().split(/\s+/).map((p) => p.split(",").map(Number));

// জমির ছবি কত বড় করে, কোথায় বসবে (৪০০×৪০০ ছবিতে)
export function fit(P, size = 216) {
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return { k: size / Math.max(x1 - x0, y1 - y0, 1), cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}
export const px = (v, [x, y]) => [200 + (x - v.cx) * v.k, 200 + (y - v.cy) * v.k];
export const ft = (v, [x, y]) => [(x - 200) / v.k + v.cx, (y - 200) / v.k + v.cy];

function hull(P) {
  const s = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (L) => { const h = []; for (const p of L) { while (h.length > 1 && turn(h.at(-2), h.at(-1), p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  return clockwise([...half(s), ...half(s.reverse())]);
}
const inside = (P, [x, y]) => P.reduce((c, [a, b], i) => { const [p, q] = P[(i + 1) % P.length]; return b > y !== q > y && x < ((p - a) * (y - b)) / (q - b) + a ? !c : c; }, false);
const spin = ([x, y], t) => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];

// জমির ভেতরে সবচেয়ে বড় চৌকো জায়গা, যেখানে বাড়িটা বসবে
function biggestRect(P) {
  const H = hull(P), angles = new Set([0]);
  H.forEach((p, i) => { const q = H[(i + 1) % H.length]; let a = Math.atan2(q[1] - p[1], q[0] - p[0]) % (Math.PI / 2); if (a > Math.PI / 4) a -= Math.PI / 2; if (a < -Math.PI / 4) a += Math.PI / 2; angles.add(+a.toFixed(3)); });
  let best = { s: 0 };
  for (const t of angles) {
    const Q = P.map((p) => spin(p, -t)), xs = Q.map((p) => p[0]), ys = Q.map((p) => p[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.max(...xs) - x0, Hh = Math.max(...ys) - y0;
    const ok = (cx, cy, w, h) => {
      const R = [[cx - w, cy - h], [cx + w, cy - h], [cx + w, cy + h], [cx - w, cy + h]];
      if (!R.every((r) => inside(Q, r))) return false;
      if (Q.some(([x, y]) => Math.abs(x - cx) < w && Math.abs(y - cy) < h)) return false;
      return !Q.some((a, i) => R.some((r, j) => cross(a, Q[(i + 1) % Q.length], r, R[(j + 1) % 4])));
    };
    for (const r of [0.62, 0.75, 0.87, 1, 1.15, 1.33, 1.6]) for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) {
      const cx = x0 + (W * i) / 16, cy = y0 + (Hh * j) / 16;
      const at = (s) => ok(cx, cy, (Math.sqrt(s * r) / 2) * 0.998, (Math.sqrt(s / r) / 2) * 0.998);
      let lo = best.s * 1.03;
      if (!lo) lo = 1;
      if (!at(lo)) continue;
      let hi = W * Hh * 1.05;
      for (let n = 0; n < 9; n++) { const m = (lo + hi) / 2; if (at(m)) lo = m; else hi = m; }
      best = { s: lo, w: Math.sqrt(lo * r), h: Math.sqrt(lo / r), c: spin([cx, cy], t), t };
    }
  }
  return best;
}

export const upright = (a) => (a > 90 ? a - 180 : a <= -90 ? a + 180 : a);

// শুধু জমিটা: দাগ, মাপ, কোণের নাম
// along: মাপের লেখাটা পাশের কতটা দূরে বসবে (আঁকার সময় মাঝখানে + থাকে বলে একটু সরে)
export function plotParts(P, v, labels = sides(P), along = 0.5) {
  const Q = P.map((p) => px(v, p)), out = [`<polygon class="p-plot" points="${Q.map((q) => q.map((n) => n.toFixed(1)).join()).join(" ")}"/>`];
  Q.forEach((a, i) => {
    const b = Q[(i + 1) % Q.length], [nx, ny] = normal(P, i);
    if (dist(a, b) < 34) return;
    const x = a[0] + (b[0] - a[0]) * along - nx * 11, y = a[1] + (b[1] - a[1]) * along - ny * 11, r = upright((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI);
    out.push(`<text class="p-t p-d" x="${x.toFixed(1)}" y="${y.toFixed(1)}" transform="rotate(${r.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})">${bn(Math.round(labels[i]))} ফুট</text>`);
  });
  return out;
}
export const NORTH = `<g pointer-events="none"><circle cx="26" cy="28" r="22" fill="#fff" stroke="#1F2E38" stroke-width="2"/><path d="M26 9l7 15h-14z" fill="#AF3A23"/><text class="p-t" x="26" y="35">উঃ</text></g>`;

// পুরো ছবি। s: { P, labels?, road, face, near: {id: "n"|"s"|"e"|"w"|true}, floors, bed, bath, extra: [] }
// রান্নাঘর অগ্নিকোণে, ঠাকুরঘর ঈশানে, বড় ঘর নৈর্ঋতে রাখে; বাকিটা শুধু আন্দাজ।
const DIRV = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
export function drawPlan(s, v = fit(s.P)) {
  const out = [], H = hull(s.P), used = H.map(() => 4);
  const per = sides(H).reduce((a, b) => a + b, 0), HL = sides(H);
  const T = (x, y, t, c = "", rot = 0) => out.push(`<text class="p-t ${c}" x="${x.toFixed(1)}" y="${y.toFixed(1)}"${rot ? ` transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})"` : ""}>${t}</text>`);

  // রাস্তা, পুকুর, রেল: সেই দিকের পাশের গা ঘেঁষে, বাইরে
  const strip = (dir, t, kind, label) => {
    let best = 0, top = -9;
    H.forEach((_, i) => { const n = normal(H, i), z = n[0] * DIRV[dir][0] + n[1] * DIRV[dir][1] - (HL[i] < per * 0.1 ? 0.6 : 0); if (z > top) { top = z; best = i; } });
    const a = px(v, H[best]), b = px(v, H[(best + 1) % H.length]), n = normal(H, best), off = used[best] + t / 2;
    used[best] += t + 4;
    const cx = (a[0] + b[0]) / 2 + n[0] * off, cy = (a[1] + b[1]) / 2 + n[1] * off, rot = upright((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI);
    const L = kind === "pond" ? Math.min(184, dist(a, b)) : 1200, box = `x="${-L / 2}" y="${-t / 2}" width="${L}" height="${t}"`;
    const inner = kind === "pond" ? `<rect class="p-pond" ${box} rx="${t / 2}"/>`
      : kind === "rail" ? `<path class="p-tie" d="M-600 0H600"/><path class="p-rail" d="M-600 -5H600M-600 5H600"/>`
      : `<rect class="p-${kind}" ${box}/>${kind === "hwy" ? `<path class="p-dash" d="M-600 0H600"/>` : ""}`;
    out.push(`<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${rot.toFixed(1)})">${inner}${label ? `<text class="p-t p-w">${label}</text>` : ""}</g>`);
  };
  if (s.road) strip(s.road, 20, "road", "রাস্তা");
  if (DIRV[s.near.pond]) strip(s.near.pond, 30, "pond", "পুকুর");
  if (DIRV[s.near.hwy]) strip(s.near.hwy, 28, "hwy");
  if (DIRV[s.near.rail]) strip(s.near.rail, 20, "rail");
  out.push(...plotParts(s.P, v, s.labels, s.along));

  const R = biggestRect(s.P), pad = 24;
  const w = R.s ? R.w * v.k - 2 * pad : 0, h = R.s ? R.h * v.k - 2 * pad : 0;
  if (w > 24 && h > 24) {
    const [cx, cy] = px(v, R.c), B = { x: -w / 2, y: -h / 2, w, h };
    out.push(`<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${((R.t * 180) / Math.PI).toFixed(1)})">`);
    const face = s.face || s.road || "e", floors = s.floors;
    const beds = Math.max(1, Math.ceil(s.bed / floors)), baths = Math.max(1, Math.ceil(s.bath / floors)), b1 = Math.ceil(beds / 2), t1 = Math.ceil(baths / 2);
    const row = (n, t, end) => [...Array(n).fill(["শোবার ঘর", 3, ""]), ...Array(t).fill(["বাথ", 1.5, "p-bath"]), ...(end ? [end] : [])];
    const kit = ["রান্না", 2.2, "p-kit"], god = s.extra.includes("god") ? ["ঠাকুর", 1.4, "p-god"] : null;
    const hall = [[s.extra.includes("dining") ? "খাবার ঘর" : "হলঘর", 3, "p-hall"]];
    if (floors > 1) hall.push(["সিঁড়ি", 1.5, ""]);
    if (s.extra.includes("shop")) hall.push(["দোকান", 1.6, ""]);
    if (s.extra.includes("garage")) hall.push(["গাড়ি", 1.6, ""]);
    const ew = face === "e" || face === "w"; // মাঝের হলঘর যেন দরজার দিকে খোলে
    if (face === "e" || face === "s") hall.reverse();
    const lanes = ew
      ? [row(beds - b1, t1, god), hall, row(b1, baths - t1, kit)]
      : [row(b1, t1).reverse(), hall, [...(god ? [god] : []), ...row(beds - b1, baths - t1), kit]];
    const share = ew ? [0.35, 0.28, 0.37] : [0.37, 0.28, 0.35];
    let a = 0;
    lanes.forEach((lane, i) => {
      const sum = lane.reduce((n, r) => n + r[1], 0);
      let p = 0;
      lane.forEach(([name, wt, cls]) => {
        const q = wt / sum;
        const r = ew ? { x: B.x + p * w, y: B.y + a * h, w: q * w, h: share[i] * h } : { x: B.x + a * w, y: B.y + p * h, w: share[i] * w, h: q * h };
        out.push(`<rect class="p-room ${cls}" x="${r.x.toFixed(1)}" y="${r.y.toFixed(1)}" width="${r.w.toFixed(1)}" height="${r.h.toFixed(1)}"/>`);
        const need = name.length * 6.4, x = r.x + r.w / 2, y = r.y + r.h / 2;
        if (name === "শোবার ঘর" && r.w < need && r.w >= 22 && r.h >= 18) T(x, y, "ঘর");
        else if (r.w >= need && r.h >= 16) T(x, y, name);
        else if (r.h >= need && r.w >= 15) T(x, y, name, "", -90);
        p += q;
      });
      a += share[i];
    });
    [0, share[0], share[0] + share[1], 1].forEach((m) => [0, 0.5, 1].forEach((u) => {
      const [x, y] = ew ? [B.x + u * w, B.y + m * h] : [B.x + m * w, B.y + u * h];
      out.push(`<rect class="p-col" x="${(x - 3.5).toFixed(1)}" y="${(y - 3.5).toFixed(1)}" width="7" height="7"/>`);
    }));
    const mid = ew ? B.y + (share[0] + share[1] / 2) * h : B.x + (share[0] + share[1] / 2) * w, d = Math.min(11, (share[1] * (ew ? h : w)) / 3);
    const E = { e: [-B.x, mid - d, -B.x, mid + d], w: [B.x, mid - d, B.x, mid + d], n: [mid - d, B.y, mid + d, B.y], s: [mid - d, -B.y, mid + d, -B.y] }[face];
    out.push(`<path class="p-door" d="M${E[0]} ${E[1]}L${E[2]} ${E[3]}"/></g>`);
  }
  out.push(NORTH);
  return out.join("");
}
