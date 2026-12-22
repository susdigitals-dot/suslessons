// বাড়ির প্ল্যান (ল্যান্ডিং পাতা): হিরোর বাড়ি, নমুনার ছবি, নিচের বার, ভিডিও। ফর্মটা barir-plan-form.html + barir-form.js-এ।
import { drawPlan } from "./plot.js?v=202612221522";
const $ = (s) => document.querySelector(s);

// হিরোর বাড়ি (শুধু বড় পর্দায়): বাইরে → রড → তার → জল, নিজে থেকেই ঘোরে
if (matchMedia("(min-width:861px)").matches && !document.documentElement.classList.contains("calm")) {
  const L = ["baire", "rod", "tar", "jol"];
  let i = 0;
  setInterval(() => { if (!document.hidden) $("#house").dataset.layer = L[(i = (i + 1) % 4)]; }, 3500);
}

$("#sample").innerHTML = drawPlan({ P: [[0, 0], [38, 0], [34, 42], [0, 42]], road: "e", face: "e", near: { pond: "w" }, floors: 1, bed: 2, bath: 1, extra: ["god", "dining"] });

// পাতার নিজের বোতাম চোখের সামনে থাকলে নিচের বার লুকোনো
const vis = new Set();
const io = new IntersectionObserver((es) => { es.forEach((x) => (x.isIntersecting ? vis.add(x.target) : vis.delete(x.target))); $("#dock").classList.toggle("off", vis.size > 0); });
document.querySelectorAll("main .btn,.hero .btn").forEach((b) => io.observe(b));

// ── ভিডিও: আগে আওয়াজ ছাড়া ছোট ফাইল চলে, বোতাম চাপলে আওয়াজ সহ শুরু থেকে (টাকার খাতার পাতার মতোই)
(()=>{const v=document.getElementById("vv"),s=document.getElementById("snd"),f=document.getElementById("vf");if(!v)return;
const PV="assets/video/barir-plan-preview.mp4",SD="assets/video/barir-plan-sound.mp4";let snd=false;
const fall=()=>{if(snd)return;if(!f.src)f.src="assets/video/barir-plan-loop.webp";f.hidden=false};
const go=()=>{if(snd||!v.paused)return;v.muted=true;const p=v.play();if(p)p.then(()=>{f.hidden=true}).catch(e=>{if(e&&e.name==="NotAllowedError")fall()})};
const on=()=>{snd=true;f.hidden=true;s.hidden=true;v.src=SD;v.muted=false;v.loop=false;v.controls=true;v.play().catch(()=>{})};
s.addEventListener("click",on);v.addEventListener("click",()=>{if(!snd)on()});f.addEventListener("click",on);
v.addEventListener("ended",()=>{if(!snd)return;snd=false;v.controls=false;v.src=PV;v.loop=true;s.hidden=false;go()});
go();v.addEventListener("canplay",go);setTimeout(()=>{if(v.paused&&!snd)fall()},2500);
["touchstart","pointerdown","scroll","keydown"].forEach(e=>addEventListener(e,go,{once:true,passive:true}));
document.addEventListener("visibilitychange",()=>{if(!document.hidden)go()})})();
