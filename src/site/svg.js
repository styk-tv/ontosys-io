// A small way to write SVG from data: el("circle", { cx, cy, r, class: "n" }, parent). No inline styles (the policy
// forbids them); every look comes from a class in site.css, and every number from an attribute.
export const NS = "http://www.w3.org/2000/svg";

export function el(name, attrs = {}, parent) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "text") e.textContent = v;
    else e.setAttribute(k, v === true ? "" : String(v));
  }
  if (parent) parent.appendChild(e);
  return e;
}

export function svg(w, h, label, parent) {
  const s = el("svg", { viewBox: `0 0 ${w} ${h}`, role: "img", "aria-label": label, preserveAspectRatio: "xMidYMid meet" });
  if (parent) parent.appendChild(s);
  return s;
}

export const clear = (node) => { while (node.firstChild) node.removeChild(node.firstChild); return node; };

// a text that keeps to a width: cut with an ellipsis
export function fit(s, max) { s = String(s ?? ""); return s.length > max ? s.slice(0, Math.max(1, max - 1)) + "…" : s; }

// a cubic path from a to b, bent so parallel edges do not overlap
export function curve(x1, y1, x2, y2, bend = 0.25) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1;
  const cx = mx - dy * bend, cy = my + dx * bend;
  return `M${x1.toFixed(1)},${y1.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
}

// an arrow head marker, once per svg
export function arrow(s, id = "arr", cls = "e") {
  const defs = el("defs", {}, s);
  const m = el("marker", { id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, defs);
  el("path", { d: "M0,0 L10,5 L0,10 z", class: `${cls} arrowhead` }, m);
  return `url(#${id})`;
}

// the tooltip every figure shares
let tipEl;
export function tip(html, x, y) {
  if (!tipEl) { tipEl = document.createElement("div"); tipEl.className = "tip"; tipEl.setAttribute("role", "tooltip"); document.body.appendChild(tipEl); }
  if (html == null) { tipEl.classList.remove("on"); return; }
  tipEl.innerHTML = html;
  const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  tipEl.style.left = `${Math.min(innerWidth - w - 8, x + 14)}px`;
  tipEl.style.top = `${y + h + 20 > innerHeight ? y - h - 12 : y + 16}px`;
  tipEl.classList.add("on");
}
export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const fmt = (n) => Number(n).toLocaleString("en-GB");

// the growth classes, as the vocabulary orders them
export const GROWTH = [["O1", "O(1)"], ["OLogN", "O(log n)"], ["ON", "O(n)"], ["ONLogN", "O(n log n)"], ["ON2", "O(n²)"], ["ON3", "O(n³)"], ["ONK", "O(nᵏ)"], ["OExp", "O(bⁿ)"]];
export const GLABEL = Object.fromEntries(GROWTH);
