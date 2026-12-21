// The eight growth classes the vocabulary names, drawn as the work each takes as n grows, on a log scale. A marker
// sweeps n by itself while in view; drag across the figure to hold it. Beside each class: how many of ontosys's own
// functions state it as their worst case.
import { el, svg, GROWTH, fmt } from "../site/svg.js";
import { whileSeen, reducedMotion } from "../site/scene.js";
import self from "../data/gen/growth.json";

const F = {
  O1: () => 1, OLogN: (n) => Math.max(1, Math.log2(n)), ON: (n) => n, ONLogN: (n) => n * Math.max(1, Math.log2(n)),
  ON2: (n) => n * n, ON3: (n) => n ** 3, ONK: (n) => n ** 4, OExp: (n) => 2 ** n,
};

export function mount(host) {
  const W = 1100, H = 360, L = 56, R = 680, T = 24, B = 316, NMAX = 64, YMAX = 1e7;
  const s = svg(W, H, "The eight growth classes: the work each takes as n grows from 1 to 64, on a log scale", host);
  const x = (n) => L + ((n - 1) / (NMAX - 1)) * (R - L);
  const y = (v) => B - (Math.log10(Math.max(1, Math.min(v, YMAX))) / Math.log10(YMAX)) * (B - T);
  for (let k = 0; k <= 7; k++) { const v = 10 ** k; el("line", { x1: L, x2: R, y1: y(v), y2: y(v), class: "grid" }, s); el("text", { x: L - 8, y: y(v) + 4, class: "t s e2", text: k === 0 ? "1" : `10${"⁰¹²³⁴⁵⁶⁷"[k]}` }, s); }
  for (const n of [1, 16, 32, 48, 64]) el("text", { x: x(n), y: B + 18, class: "t s c", text: `n = ${n}` }, s);
  el("line", { x1: L, x2: R, y1: B, y2: B, class: "ax" }, s);
  el("text", { x: L, y: T - 8, class: "t s", text: "steps of work (log scale)" }, s);
  const paths = {};
  for (const [g] of GROWTH) {
    let d = "";
    for (let n = 1; n <= NMAX; n += 0.5) { const v = F[g](n); if (v > YMAX) { d += `L${x(n).toFixed(1)},${y(YMAX).toFixed(1)}`; break; } d += `${d ? "L" : "M"}${x(n).toFixed(1)},${y(v).toFixed(1)}`; }
    paths[g] = el("path", { d, class: `gcurve gs-${g}`, pathLength: 1 }, s);
  }
  const marker = el("line", { x1: x(16), x2: x(16), y1: T, y2: B, class: "nmark" }, s);
  const nText = el("text", { x: x(16), y: T - 8, class: "t b c acc", text: "n = 16" }, s);
  // the legend: the class, its work at n, and how many of ontosys's functions state it as their worst case
  const LX = 720, rowH = 37;
  const max = Math.max(...GROWTH.map(([g]) => self.upper[g] || 0), 1);
  const rows = GROWTH.map(([g, label], i) => {
    const yy = T + 8 + i * rowH;
    const r = el("g", { class: "glegend", tabindex: 0 }, s);
    el("rect", { x: LX, y: yy, width: 14, height: 14, rx: 3, class: `gf-${g}` }, r);
    el("text", { x: LX + 22, y: yy + 12, class: "t m b", text: label }, r);
    const at = el("text", { x: LX + 128, y: yy + 12, class: "t m s", text: "" }, r);
    el("rect", { x: LX + 22, y: yy + 19, width: Math.max(2, ((self.upper[g] || 0) / max) * 250), height: 6, rx: 3, class: `gf-${g} gbar` }, r);
    el("text", { x: LX + 280, y: yy + 26, class: "t s e2", text: fmt(self.upper[g] || 0) }, r);
    const hi = (on) => { for (const k in paths) paths[k].classList.toggle("dim", on && k !== g); r.classList.toggle("on", on); };
    r.addEventListener("pointerenter", () => hi(true)); r.addEventListener("pointerleave", () => hi(false));
    r.addEventListener("focus", () => hi(true)); r.addEventListener("blur", () => hi(false));
    return { g, at };
  });
  el("text", { x: LX + 22, y: T + 8 + 8 * rowH + 12, class: "t s", text: `ontosys's own functions, by the worst case they state; ${fmt(self.noBound)} state none` }, s);
  const setN = (n) => {
    n = Math.max(1, Math.min(NMAX, Math.round(n)));
    marker.setAttribute("x1", x(n)); marker.setAttribute("x2", x(n));
    nText.setAttribute("x", x(n)); nText.textContent = `n = ${n}`;
    for (const r of rows) { const v = F[r.g](n); r.at.textContent = v >= 1e9 ? `${v.toExponential(1)} steps` : `${fmt(Math.round(v))} steps`; }
  };
  setN(16);
  let n = 16, dir = 1, held = false;
  const toN = (e) => { const b = s.getBoundingClientRect(); const px = ((e.clientX - b.left) / b.width) * W; return 1 + ((px - L) / (R - L)) * (NMAX - 1); };
  s.addEventListener("pointermove", (e) => { const v = toN(e); if (v >= 1 && v <= NMAX) { held = true; setN(v); } });
  s.addEventListener("pointerleave", () => { held = false; });
  if (!reducedMotion()) s.classList.add("draw");
  whileSeen(host, () => { if (held) return; n += dir; if (n >= NMAX || n <= 1) dir = -dir; setN(n); }, 160);
}

const host = document.getElementById("growth-svg");
if (host) mount(host);
