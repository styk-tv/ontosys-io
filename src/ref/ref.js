// The reference pages' figures (the vocabulary, the costs, the releases): each is drawn on the server, whole, and
// grows in when it first comes into view (it holds still under prefers-reduced-motion, and without this script).
// Every mark with a data-tip shows it on hover and on keyboard focus.
import { tip } from "../site/svg.js";
import { whenSeen, reducedMotion } from "../site/scene.js";

const STAGGER = [[".sb-g", 55, 1100], [".h-bar", 7, 700], [".waffle use", 3, 900], [".tl-mark", 0, 0]];

for (const fig of document.querySelectorAll(".fig-grow")) {
  if (reducedMotion()) continue;
  fig.classList.add("fig-anim");
  for (const [sel, step, cap] of STAGGER) fig.querySelectorAll(sel).forEach((m, i) => { m.style.transitionDelay = `${Math.min(i * step, cap)}ms`; });
  whenSeen(fig, () => requestAnimationFrame(() => requestAnimationFrame(() => {
    fig.classList.add("seen");
    if (fig.classList.contains("tl-fig")) playTimeline(fig);
  })), 0.15);
}

// the releases' timeline plays through history once: each tag appears at its turn and the caption names it
function playTimeline(fig) {
  const marks = [...fig.querySelectorAll(".tl-mark")].sort((a, b) => a.dataset.i - b.dataset.i);
  const cap = document.getElementById(fig.dataset.cap);
  const each = Math.max(45, Math.min(110, 4200 / marks.length));
  marks.forEach((m, k) => setTimeout(() => {
    m.classList.add("on");
    if (cap && !fig.matches(":hover")) cap.innerHTML = m.dataset.tip;
  }, k * each));
}
if (reducedMotion() || !document.querySelector(".tl-fig.fig-anim")) for (const m of document.querySelectorAll(".tl-mark")) m.classList.add("on");

// hover and focus
let cur = null;
const show = (t, x, y) => { cur = t; tip(t.dataset.tip, x, y); };
document.addEventListener("pointerover", (e) => { const t = e.target.closest?.("[data-tip]"); if (t) show(t, e.clientX, e.clientY); });
document.addEventListener("pointermove", (e) => { if (cur && cur.contains(e.target)) tip(cur.dataset.tip, e.clientX, e.clientY); });
document.addEventListener("pointerout", (e) => { const t = e.target.closest?.("[data-tip]"); if (t && !t.contains(e.relatedTarget)) { cur = null; tip(null); } });
document.addEventListener("focusin", (e) => { const t = e.target.closest?.("[data-tip]"); if (t) { const r = t.getBoundingClientRect(); show(t, r.left + r.width / 2, r.bottom); } });
document.addEventListener("focusout", () => { cur = null; tip(null); });
addEventListener("scroll", () => { if (cur) { cur = null; tip(null); } }, { passive: true });

// terms at work: under reduced motion nothing travels along a link
if (reducedMotion()) for (const s of document.querySelectorAll("svg.aw")) s.pauseAnimations?.();

// a reel of terms at work: one at a time, the next every few seconds while in view, until a visitor takes over
for (const reel of document.querySelectorAll("[data-reel]")) {
  const slides = [...reel.querySelectorAll(".aw-slide")], dots = [...reel.querySelectorAll(".aw-dot")];
  const nav = reel.querySelector(".aw-nav"), play = reel.querySelector(".aw-play");
  if (slides.length < 2) continue;
  reel.classList.add("reel-on");
  nav.hidden = false;
  let i = 0, timer = 0, seen = false, playing = !reducedMotion(), held = false;
  const go = (k) => {
    i = (k + slides.length) % slides.length;
    slides.forEach((s, j) => s.classList.toggle("on", j === i));
    dots.forEach((d, j) => d.setAttribute("aria-current", String(j === i)));
    // the figure draws itself in again, each time it comes round
    const f = slides[i].querySelector(".aw-fig");
    if (f && f.classList.contains("fig-anim")) { f.classList.remove("seen"); requestAnimationFrame(() => requestAnimationFrame(() => f.classList.add("seen"))); }
  };
  const tick = () => { clearTimeout(timer); if (playing && seen && !held) timer = setTimeout(() => { go(i + 1); tick(); }, 5200); };
  const take = () => { playing = false; play.textContent = "Play"; clearTimeout(timer); };
  play.textContent = playing ? "Pause" : "Play";
  play.addEventListener("click", () => { playing = !playing; play.textContent = playing ? "Pause" : "Play"; if (playing) { go(i + 1); } tick(); });
  reel.querySelector(".aw-prev").addEventListener("click", () => { take(); go(i - 1); });
  reel.querySelector(".aw-next").addEventListener("click", () => { take(); go(i + 1); });
  dots.forEach((d, j) => d.addEventListener("click", () => { take(); go(j); }));
  reel.addEventListener("pointerenter", () => { held = true; clearTimeout(timer); });
  reel.addEventListener("pointerleave", () => { held = false; tick(); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; tick(); }, { threshold: 0.3 }).observe(reel);
  go(0);
}
