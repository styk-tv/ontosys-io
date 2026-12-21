// One function's neighbourhood: what calls it on the left, what it calls on the right, the function in the middle.
// Edges draw themselves in; each neighbour is a link to its own neighbourhood. Drawn at the width it has on screen.
import { el, svg, clear, tip, fit, fmt, esc } from "../site/svg.js";
import { reducedMotion } from "../site/scene.js";
import { fn, glabel, areaShort } from "./data.js";

export const SIDE = 12;

// { i, ins, outs, nIn, nOut, next, from } → { svg, pos(j) }
export function drawHood(host, W, { i, ins, outs, nIn = ins.length, nOut = outs.length, next = null, from = null, label = "" }) {
  clear(host);
  const f = fn(i);
  const wide = W >= 680;
  const rowH = wide ? 30 : 32;
  const rows = Math.max(ins.length + (nIn > ins.length ? 1 : 0), outs.length + (nOut > outs.length ? 1 : 0), 3);
  const top = 30;
  const H = Math.round(top + rows * rowH + 22);
  const cw = wide ? Math.min(300, W * 0.3) : Math.round(W * 0.3);
  const gap = wide ? 70 : 16;
  const colW = Math.round((W - 16 - cw - 2 * gap) / 2);
  const lx = 8, rx = W - 8 - colW, cx = W / 2, cy = top + (rows * rowH) / 2 - rowH / 2 + 8;
  const s = svg(W, H, label || `The neighbourhood of ${f.label}: ${nIn} callers and ${nOut} callees`, host);
  s.classList.add("hood");
  const anim = !reducedMotion();
  const layerE = el("g", {}, s), layerN = el("g", {}, s);
  el("text", { x: lx, y: 16, class: "t s hood-h", text: nIn ? `${fmt(nIn)} caller${nIn === 1 ? "" : "s"}` : "no callers" }, s);
  el("text", { x: W - 8, y: 16, class: "t s e2 hood-h", text: nOut ? `calls ${fmt(nOut)}` : "calls none" }, s);
  const chars = Math.max(6, Math.floor((colW - (wide ? 30 : 16)) / (wide ? 7 : 6.4)));
  const where = new Map();

  const side = (list, n, x, dir) => {
    const total = list.length + (n > list.length ? 1 : 0);
    const y0 = cy - ((total - 1) * rowH) / 2;
    list.forEach((j, k) => {
      const g = fn(j);
      if (!g) return;
      const y = y0 + k * rowH;
      where.set(j, { x: x + colW / 2, y });
      // the edge: from the caller's right side into the function, or from the function out to the callee
      const [x1, y1, x2, y2] = dir < 0 ? [x + colW, y, cx - cw / 2, cy] : [cx + cw / 2, cy, x, y];
      const dx = (x2 - x1) * 0.5;
      const p = el("path", { d: `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`, class: `hood-e ${dir < 0 ? "in" : "out"}${j === next ? " nx" : ""}`, pathLength: 1, "data-j": j }, layerE);
      if (anim && j !== next) { p.classList.add("draw"); p.style.animationDelay = `${120 + k * 45}ms`; }
      const other = g.area !== f.area;
      const a = el("a", { href: `#fn=${j}`, class: `hood-n${j === next ? " nx" : ""}`, "aria-label": `${dir < 0 ? "called by" : "calls"} ${g.label}, ${g.path} line ${g.sl}` }, layerN);
      if (anim) { a.classList.add("enter"); a.style.animationDelay = `${60 + k * 45}ms`; }
      el("rect", { x, y: y - rowH / 2 + 3, width: colW, height: rowH - 6, rx: 6, class: "hood-box" }, a);
      el("rect", { x: dir < 0 ? x + colW - 5 : x, y: y - rowH / 2 + 3, width: 5, height: rowH - 6, class: `hood-g gf-${g.up || "none"}` }, a);
      const tag = wide && other ? areaShort(g.area) : "";
      const tagChars = tag ? Math.min(tag.length, 12) : 0;
      el("text", { x: dir < 0 ? x + 9 : x + 12, y: y + 4, class: "t m hood-t", text: fit(g.label, chars - (tag ? tagChars + 1 : 0)) }, a);
      if (tag) el("text", { x: dir < 0 ? x + colW - 10 : x + colW - 5, y: y + 4, class: "t s e2 hood-tag", text: fit(tag, tagChars) }, a);
      if (j === next) el("rect", { x: x - 3, y: y - rowH / 2, width: colW + 6, height: rowH, rx: 8, class: "hood-ring pulse" }, a);
      const html = `<b>${esc(g.label)}</b><br><code>${esc(g.path)}:${g.sl}–${g.el}</code><br>folder ${esc(areaShort(g.area))}<br>cognitive ${fmt(g.cg)} · cyclomatic ${fmt(g.cy)} · fan-in ${fmt(g.fi)} · fan-out ${fmt(g.fo)}<br>growth ${glabel(g.lo)} … ${g.up ? glabel(g.up) : "no bound stated"}`;
      const hi = (on) => { p.classList.toggle("hi", on); a.classList.toggle("hi", on); };
      a.addEventListener("pointermove", (e) => { hi(true); tip(html, e.clientX, e.clientY); });
      a.addEventListener("pointerleave", () => { hi(false); tip(null); });
      a.addEventListener("focus", () => { hi(true); const r = a.getBoundingClientRect(); tip(html, r.left, r.bottom); });
      a.addEventListener("blur", () => { hi(false); tip(null); });
    });
    if (n > list.length) {
      const y = y0 + list.length * rowH;
      el("text", { x: dir < 0 ? x + colW - 4 : x + 4, y: y + 4, class: `t s hood-more${dir < 0 ? " e2" : ""}`, text: `and ${fmt(n - list.length)} more` }, layerN);
    }
    if (!list.length) el("text", { x: dir < 0 ? x + colW / 2 : x + colW / 2, y: cy + 4, class: "t s c hood-none", text: dir < 0 ? "nothing in the repository calls it" : "calls nothing in the repository" }, layerN);
  };
  side(ins, nIn, lx, -1);
  side(outs, nOut, rx, 1);

  // the function itself
  const ch = wide ? 74 : 86;
  const c = el("g", { class: "hood-c" }, s);
  el("rect", { x: cx - cw / 2, y: cy - ch / 2, width: cw, height: ch, rx: 12, class: "hood-cbox" }, c);
  el("rect", { x: cx - cw / 2, y: cy + ch / 2 - 6, width: cw, height: 6, class: `gf-${f.up || "none"} hood-cg` }, c);
  el("text", { x: cx, y: cy - ch / 2 + 24, class: "t m b c hood-ct", text: fit(f.label, Math.floor((cw - 16) / (wide ? 8.4 : 7.4))) }, c);
  el("text", { x: cx, y: cy - ch / 2 + 42, class: "t s c", text: fit(`${f.path.split("/").pop()}:${f.sl}–${f.el}`, Math.floor((cw - 12) / 6)) }, c);
  el("text", { x: cx, y: cy - ch / 2 + 58, class: "t s c", text: wide ? `cognitive ${fmt(f.cg)} · ${glabel(f.lo)} … ${f.up ? glabel(f.up) : "no bound"}` : `cog. ${fmt(f.cg)}` }, c);
  if (!wide) el("text", { x: cx, y: cy - ch / 2 + 72, class: "t s c", text: `${glabel(f.lo)}…${f.up ? glabel(f.up) : "?"}` }, c);
  if (anim && from) {
    c.style.transform = `translate(${from.x - cx}px, ${from.y - cy}px)`;
    c.getBoundingClientRect();
    requestAnimationFrame(() => { c.classList.add("move"); c.style.transform = "translate(0px, 0px)"; });
  } else if (anim) c.classList.add("enter");
  return { svg: s, pos: (j) => where.get(j), wide };
}

// a neighbour list ranked the way the tour ranks it: most calls in and out first, then by name
export function rank(list, deg, label) {
  return [...list].sort((a, b) => deg(b) - deg(a) || (label(a) < label(b) ? -1 : 1));
}
