// The smaller figures of /graph/: the build's phases, the growth classes across ontosys's own code, why bounds are
// missing, the hot lists' bars, and the call cycles as rings. Each fills in when it comes into view.
import { el, svg, clear, tip, fit, fmt, esc } from "../site/svg.js";
import { whenSeen, reducedMotion } from "../site/scene.js";
import { G, fn, glabel, ORDER, atWidth, termHref } from "./data.js";

const seen = (node) => whenSeen(node, () => node.classList.add("seen"), 0.15);

// ---- the build, phase by phase: time as width, peak memory as a step line ----
export function mountPhases() {
  const host = document.getElementById("g-phases-svg");
  if (!host) return;
  const P = G.phases;
  const total = P.reduce((s, p) => s + p.ms, 0), peak = Math.max(...P.map((p) => p.peak_mb));
  atWidth(host, (W) => {
    clear(host);
    const H = 132, L = 4, R = W - 4, y0 = 34, bh = 26;
    const s = svg(W, H, `ontosys building its own code: ${P.length} phases in ${fmt(total)} ms, at most ${fmt(peak)} MB of memory`, host);
    s.classList.add("g-ph");
    let x = L;
    const sx = (ms) => (ms / total) * (R - L);
    el("text", { x: L, y: 14, class: "t s", text: `${fmt(total)} ms in all` }, s);
    el("text", { x: R, y: 14, class: "t s e2", text: `peak ${fmt(peak)} MB` }, s);
    let line = "";
    P.forEach((p, k) => {
      const w = sx(p.ms);
      const g = el("g", { class: `g-ph-seg k${k % 2}`, tabindex: 0, "aria-label": `${p.phase}: ${p.ms} ms, ${p.peak_mb} MB at peak` }, s);
      const r = el("rect", { x: x + 0.5, y: y0, width: Math.max(0.5, w - 1), height: bh, rx: 3, class: "g-ph-r" }, g);
      r.style.transitionDelay = `${k * 70}ms`;
      if (w > 46) el("text", { x: x + 5, y: y0 + 17, class: "t s g-ph-t", text: fit(p.phase, Math.floor((w - 8) / 6)) }, g);
      const my = y0 + bh + 54 - (p.peak_mb / peak) * 48;
      line += `${line ? "L" : "M"}${x.toFixed(1)},${my.toFixed(1)} L${(x + w).toFixed(1)},${my.toFixed(1)} `;
      const html = `<b>${esc(p.phase)}</b><br>${fmt(p.ms)} ms · ${fmt(p.peak_mb)} MB at peak`;
      g.addEventListener("pointermove", (e) => tip(html, e.clientX, e.clientY));
      g.addEventListener("pointerleave", () => tip(null));
      x += w;
    });
    el("line", { x1: L, x2: R, y1: y0 + bh + 54, y2: y0 + bh + 54, class: "ax" }, s);
    el("path", { d: line, class: "g-ph-mem", pathLength: 1 }, s);
    el("text", { x: L, y: H - 2, class: "t s", text: "memory at peak, phase by phase" }, s);
    seen(s);
  });
}

// ---- lower and upper bound across every function, as two stacked bars ----
export function mountGrowth() {
  const host = document.getElementById("g-gcls-svg");
  const cap = document.getElementById("g-gcls-cap");
  if (!host) return;
  const N = G.counts.functions, g = G.growth;
  const bars = [
    ["On every path (lower bound)", ORDER.map((c) => [c, g.lower[c] || 0]), "lowerClass"],
    ["At worst (upper bound)", [...ORDER.map((c) => [c, g.upper[c] || 0]), ["none", g.noBound]], "upperClass"],
  ];
  atWidth(host, (W) => {
    clear(host);
    const narrow = W < 640;
    const L = narrow ? 12 : 200, R = W - 14, H = narrow ? 218 : 170;
    const s = svg(W, H, `ontosys's ${fmt(N)} functions by the growth class of their lower and upper bounds`, host);
    s.classList.add("g-gc");
    bars.forEach(([name, parts, t], b) => {
      const y = narrow ? 30 + b * 84 : 34 + b * 62;
      const ty = narrow ? y - 8 : y + 21;
      const a = el("a", { href: termHref(t) }, s);
      el("text", { x: narrow ? L : L - 14, y: ty, class: `t b${narrow ? "" : " e2"}`, text: name }, a);
      let x = L;
      parts.forEach(([c, n], k) => {
        if (!n) return;
        const w = (n / N) * (R - L);
        const gg = el("g", { class: "g-gc-seg", tabindex: 0, "aria-label": `${name}: ${n} functions ${c === "none" ? "state none" : glabel(c)}` }, s);
        const r = el("rect", { x, y, width: Math.max(1.5, w - 1), height: 30, rx: 3, class: `gf-${c} g-gc-r` }, gg);
        r.style.transitionDelay = `${b * 300 + k * 60}ms`;
        if (w > 52) el("text", { x: x + 6, y: y + 19, class: "t s g-gc-t", text: `${c === "none" ? "no bound" : glabel(c)} ${fmt(n)}` }, gg);
        const say = `<b>${name}</b>: ${fmt(n)} functions ${c === "none" ? "state no upper bound" : `state ${glabel(c)}`} (${((n / N) * 100).toFixed(1)}%)`;
        const on = (e) => { cap.innerHTML = say; tip(say, e.clientX, e.clientY); };
        gg.addEventListener("pointermove", on);
        gg.addEventListener("pointerleave", () => tip(null));
        gg.addEventListener("focus", () => { cap.innerHTML = say; });
        x += w;
      });
    });
    // a legend for the thin ones
    const ly = narrow ? 196 : 158;
    let lx = L;
    for (const c of [...ORDER, "none"]) {
      const n = (g.upper[c] || 0) + (g.lower[c] || 0) + (c === "none" ? g.noBound : 0);
      if (!n) continue;
      const label = c === "none" ? "none stated" : glabel(c);
      const lw = label.length * 6.6 + 22;
      if (lx + lw > R) break;
      el("rect", { x: lx, y: ly - 9, width: 10, height: 10, rx: 2, class: `gf-${c}` }, s);
      el("text", { x: lx + 14, y: ly, class: "t s", text: label }, s);
      lx += lw;
    }
    seen(s);
  });
}

// ---- why bounds are missing, what they assume, how loops are bounded, what is worth a look ----
export function mountWhy() {
  for (const k of ["blockers", "loops", "assumptions", "findings"]) {
    const fig = document.getElementById(`g-why-${k}`);
    if (!fig) continue;
    const host = document.createElement("div");
    fig.appendChild(host);
    const list = G.why[k];
    const max = Math.max(...list.map((x) => x[1]));
    atWidth(host, (W) => {
      clear(host);
      const rowH = 40, H = list.length * rowH + 6;
      const s = svg(W, H, `${fig.querySelector("figcaption")?.textContent || k}: ${list.map(([t, n]) => `${t} ${n}`).join(", ")}`, host);
      s.classList.add("g-why-svg");
      const nw = 52, bw = W - nw - 4;
      list.forEach(([t, n, label, comment], i) => {
        const y = i * rowH + 4;
        const a = el("a", { href: termHref(t), class: "g-why-row", "aria-label": `${t}: ${n}` }, s);
        el("rect", { x: 0, y, width: W, height: rowH - 4, class: "g-why-hit" }, a);
        el("text", { x: 0, y: y + 12, class: "t m b g-why-t", text: fit(t, Math.floor(bw / 7)) }, a);
        if (W > 360 && label && label !== t) el("text", { x: Math.min(bw, t.length * 7 + 10), y: y + 12, class: "t s", text: fit(label, Math.max(4, Math.floor((bw - t.length * 7 - 10) / 6))) }, a);
        const r = el("rect", { x: 0, y: y + 19, width: Math.max(2, (n / max) * bw), height: 9, rx: 3, class: `g-why-bar ${k}` }, a);
        r.style.transitionDelay = `${i * 60}ms`;
        el("text", { x: W - 2, y: y + 28, class: "t s e2 num", text: fmt(n) }, a);
        const html = `<b>${esc(t)}</b>${label && label !== t ? ` · ${esc(label)}` : ""}<br>${comment ? esc(comment) + "<br>" : ""}${fmt(n)} in ontosys's own code`;
        a.addEventListener("pointermove", (e) => tip(html, e.clientX, e.clientY));
        a.addEventListener("pointerleave", () => tip(null));
        a.addEventListener("focus", () => { const b = a.getBoundingClientRect(); tip(html, b.left, b.bottom); });
        a.addEventListener("blur", () => tip(null));
      });
      seen(s);
    });
  }
}

// ---- the hot lists' bars ----
export function mountHot() {
  const box = document.querySelector(".gh");
  if (!box) return;
  whenSeen(box, () => box.querySelectorAll(".gh-bar[data-w]").forEach((b, k) => setTimeout(() => { b.style.width = `${b.dataset.w}%`; }, 25 * k)));
}

// ---- the call cycles, each a ring ----
export function mountCycles() {
  const host = document.getElementById("g-cycles");
  if (!host) return;
  G.cycles.forEach((c, k) => {
    const card = document.createElement("figure");
    card.className = "g-cyc";
    const fns = c.m.map((i) => fn(i));
    const files = [...new Set(fns.map((f) => f.path))];
    const cap = document.createElement("figcaption");
    cap.innerHTML = `<b>${fmt(c.m.length)} functions, ${fmt(c.e.length)} calls</b> <small>${files.map((p) => `<code>${esc(p.replace(/^lib\/rust\/src\//, ""))}</code>`).join(", ")}</small>`;
    // the larger cycles get a wide card where there is room; a pair of functions is drawn side by side
    const roomy = matchMedia("(min-width: 720px)").matches;
    const big = c.m.length >= 5;
    if (big) card.classList.add("big");
    const pair = c.m.length === 2;
    const W = big && roomy ? 520 : big ? 340 : 320, H = big ? (roomy ? 270 : 250) : pair ? 130 : 220, cx = W / 2, cy = H / 2 - 4, R = big ? (roomy ? 96 : 70) : 60;
    const s = svg(W, H, `A call cycle of ${c.m.length} functions: ${fns.map((f) => f.label).join(", ")}`);
    s.classList.add("g-ring");
    const mk = `cyc-arr-${k}`;
    const defs = el("defs", {}, s);
    const m = el("marker", { id: mk, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse" }, defs);
    el("path", { d: "M0,0 L10,5 L0,10 z", class: "g-ring-head" }, m);
    const P = pair ? [[cx - 72, cy - 14, Math.PI / 2], [cx + 72, cy - 14, Math.PI / 2]]
      : c.m.map((_, j) => { const a = -Math.PI / 2 + (j / c.m.length) * Math.PI * 2; return [cx + R * Math.cos(a), cy + R * Math.sin(a), a]; });
    if (!pair) el("circle", { cx, cy, r: R, class: "g-ring-guide" }, s);
    const nr = 9;
    for (const [a, b] of c.e) {
      const [x1, y1] = P[a], [x2, y2] = P[b];
      const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 1;
      const ux = dx / d, uy = dy / d;
      // bend each call the same way, so a call each way between two functions draws two arcs
      const sx = x1 + ux * nr, sy = y1 + uy * nr, ex = x2 - ux * (nr + 2), ey = y2 - uy * (nr + 2);
      const bend = pair ? 0.28 : 0.18;
      const mx = (sx + ex) / 2 + uy * d * bend, my = (sy + ey) / 2 - ux * d * bend;
      el("path", { d: `M${sx.toFixed(1)},${sy.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`, class: "g-ring-e", "marker-end": `url(#${mk})` }, s);
    }
    fns.forEach((f, j) => {
      const [x, y, ang] = P[j];
      const a = el("a", { href: `#fn=${f.i}`, class: "g-ring-n", "aria-label": `${f.label}, ${f.path} line ${f.sl}` }, s);
      el("circle", { cx: x, cy: y, r: nr, class: "g-ring-c" }, a);
      const right = Math.cos(ang) > 0.2, left = Math.cos(ang) < -0.2;
      const tx = x + Math.cos(ang) * (nr + 6), ty = pair ? y + 40 : y + Math.sin(ang) * (nr + 6) + (Math.abs(Math.cos(ang)) < 0.2 ? (Math.sin(ang) > 0 ? 10 : -2) : 4);
      const room = pair ? 140 : right ? W - tx - 2 : left ? tx - 2 : W;
      el("text", { x: tx, y: ty, class: `t m g-ring-t${right ? "" : left ? " e2" : " c"}`, text: fit(f.label, Math.min(22, Math.floor(room / 6.4))) }, a);
      const html = `<b>${esc(f.label)}</b><br><code>${esc(f.path)}:${f.sl}–${f.el}</code><br>cognitive ${fmt(f.cg)} · fan-in ${fmt(f.fi)} · fan-out ${fmt(f.fo)}`;
      a.addEventListener("pointermove", (e) => tip(html, e.clientX, e.clientY));
      a.addEventListener("pointerleave", () => tip(null));
    });
    card.append(s, cap);
    host.appendChild(card);
    seen(card);
  });
  void reducedMotion; void ORDER;
}
