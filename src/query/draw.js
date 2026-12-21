// An answer drawn: a graph answer (CONSTRUCT, DESCRIBE) as nodes and edges settling under a force layout; a count by
// label as bars; rows that relate IRIs as a drawing of those relations. Anything else says so and leaves it to the table.
import { el, svg, clear, fit, tip, esc, fmt, GLABEL } from "../site/svg.js";
import { shorten, termHref } from "../os/client.js";
import { reducedMotion } from "../site/scene.js";

const isNum = (t) => t && t.type === "literal" && /#(integer|decimal|double|float|long|int)$/.test(t.datatype);
const growthOf = (t) => (t && t.type === "iri" ? (/^https:\/\/ontosys\.io\/ns\/code#(O1|OLogN|ON|ONLogN|ON2|ON3|ONK|OExp)$/.exec(t.value) || [])[1] : null);
const name = (t) => (t.type === "iri" ? t.label || shorten(t.value).replace(/^…\//, "") : t.value);
const key = (t) => `${t.type}:${t.value}`;

export function draw(host, answer) {
  clear(host);
  if (answer.kind === "ask") { host.innerHTML = `<p class="empty">A yes or no: <b>${answer.boolean ? "yes" : "no"}</b>.</p>`; return "ask"; }
  if (!answer.rows.length) { host.innerHTML = `<p class="empty">No rows to draw.</p>`; return "empty"; }
  if (answer.kind === "graph") return graph(host, answer.rows.map((r) => [r.s, r.p, r.o]));
  const vars = answer.vars;
  const first = answer.rows[0];
  const num = vars.find((v) => answer.rows.every((r) => !r[v] || isNum(r[v])) && isNum(first[v]));
  const lab = vars.find((v) => v !== num && first[v] && !isNum(first[v]));
  if (num && lab && answer.rows.length <= 80) return bars(host, answer.rows, lab, num);
  const iris = vars.filter((v) => answer.rows.some((r) => r[v]?.type === "iri"));
  if (iris.length >= 2) {
    const trip = [];
    for (const r of answer.rows) for (const v of iris.slice(1)) if (r[iris[0]] && r[v]) trip.push([r[iris[0]], { type: "iri", value: v, label: v }, r[v]]);
    return graph(host, trip);
  }
  host.innerHTML = `<p class="empty">Nothing here to draw as a graph or as bars: the table shows it.</p>`;
  return "none";
}

function bars(host, rows, lab, num) {
  // drawn at the width of its box, so its text keeps its size on a phone as on a desk
  const W = Math.max(320, Math.min(900, Math.round(host.clientWidth || 900))), rowH = 26, top = 10, L = Math.min(300, Math.round(W * 0.36));
  const chars = Math.max(12, Math.min(40, Math.floor((L - 14) / 7)));
  const H = top * 2 + rows.length * rowH;
  const s = svg(W, H, `${num} for each ${lab}, as bars`, host);
  const max = Math.max(...rows.map((r) => Number(r[num]?.value || 0)), 1);
  rows.forEach((r, i) => {
    const y = top + i * rowH;
    const v = Number(r[num]?.value || 0);
    const g = growthOf(r[lab]);
    el("text", { x: L - 10, y: y + 17, class: "t m e2", text: fit(g ? GLABEL[g] : name(r[lab]), chars) }, s);
    const bar = el("rect", { x: L, y: y + 5, width: 0, height: rowH - 10, rx: 4, class: g ? `gf-${g}` : "qb-bar" }, s);
    el("text", { x: L + 8 + ((W - L - 80) * v) / max, y: y + 17, class: "t s qb-v", text: fmt(v) }, s);
    const w = Math.max(2, ((W - L - 80) * v) / max);
    if (reducedMotion()) bar.setAttribute("width", w);
    else setTimeout(() => { bar.setAttribute("width", w); }, 20 + i * 25);
    bar.addEventListener("pointermove", (e) => tip(`<b>${esc(name(r[lab]))}</b><br>${esc(num)}: ${fmt(v)}`, e.clientX, e.clientY));
    bar.addEventListener("pointerleave", () => tip(null));
  });
  return "bars";
}

// a force layout that settles in front of you: repulsion between every pair, springs along edges, a pull to the middle
function graph(host, triples) {
  // drawn at the width of its box: on a phone, taller than wide, with fewer nodes and fewer names, so both stay legible
  const W = Math.max(320, Math.min(900, Math.round(host.clientWidth || 900))), narrow = W < 600;
  const H = narrow ? Math.round(W * 1.25) : 560;
  let nodes = new Map(), edges = [];
  for (const [s, p, o] of triples) {
    for (const t of [s, o]) if (!nodes.has(key(t))) nodes.set(key(t), { t, deg: 0 });
    nodes.get(key(s)).deg++; nodes.get(key(o)).deg++;
    edges.push({ a: key(s), b: key(o), p });
  }
  let note = "";
  const MAX = narrow ? 90 : 160;
  if (nodes.size > MAX) {
    const keep = new Set([...nodes.values()].sort((x, y) => y.deg - x.deg).slice(0, MAX).map((n) => key(n.t)));
    note = `The ${MAX} most connected of ${fmt(nodes.size)} nodes, and the ${fmt(edges.filter((e) => keep.has(e.a) && keep.has(e.b)).length)} edges among them; the table holds every row.`;
    edges = edges.filter((e) => keep.has(e.a) && keep.has(e.b));
    nodes = new Map([...nodes].filter(([k]) => keep.has(k)));
  }
  const N = [...nodes.values()];
  N.forEach((n, i) => { const a = (i / N.length) * Math.PI * 2; n.x = W / 2 + Math.cos(a) * W * 0.22 * Math.random(); n.y = H / 2 + Math.sin(a) * H * 0.28 * Math.random(); n.vx = 0; n.vy = 0; n.r = 4 + Math.min(10, Math.sqrt(n.deg) * 2); });
  const E = edges.map((e) => ({ a: nodes.get(e.a), b: nodes.get(e.b), p: e.p })).filter((e) => e.a && e.b);
  const s = svg(W, H, `The answer as a graph: ${N.length} nodes and ${E.length} edges`, host);
  const gE = el("g", {}, s), gN = el("g", {}, s);
  const lines = E.map((e) => el("line", { class: e.a === e.b ? "e faint" : "e" }, gE));
  // name the most connected, so the names stay readable
  const named = new Set([...N].sort((x, y) => y.deg - x.deg).slice(0, N.length < (narrow ? 16 : 40) ? N.length : narrow ? 12 : 24));
  const dots = N.map((n) => {
    const g = el("g", { class: "qb-node", tabindex: 0 }, gN);
    const fn = n.t.type === "iri" && /\/fn\//.test(n.t.value);
    const term = n.t.type === "iri" && termHref(n.t.value);
    el("circle", { r: n.r, class: `n ${fn ? "fn" : term ? "lit" : n.t.type === "literal" ? "file" : ""}` }, g);
    if (named.has(n)) el("text", { x: n.r + 3, y: 4, class: "t s", text: fit(name(n.t), narrow ? 18 : 26) }, g);
    const html = `<b>${esc(name(n.t))}</b><br><code>${esc(n.t.value.length > 120 ? n.t.value.slice(0, 120) + "…" : n.t.value)}</code><br>${n.deg} edge${n.deg === 1 ? "" : "s"}`;
    g.addEventListener("pointermove", (ev) => { if (!drag) tip(html, ev.clientX, ev.clientY); });
    g.addEventListener("pointerleave", () => tip(null));
    g.addEventListener("dblclick", () => { if (term) location.href = term; });
    g.addEventListener("pointerdown", (ev) => { drag = n; g.setPointerCapture(ev.pointerId); heat(0.5); });
    return g;
  });
  let drag = null;
  const pt = (ev) => { const b = s.getBoundingClientRect(); return [((ev.clientX - b.left) / b.width) * W, ((ev.clientY - b.top) / b.height) * H]; };
  s.addEventListener("pointermove", (ev) => { if (drag) { [drag.x, drag.y] = pt(ev); drag.vx = drag.vy = 0; } });
  s.addEventListener("pointerup", () => { drag = null; });
  let alpha = 1, raf = 0;
  const k = Math.sqrt((W * H) / Math.max(1, N.length)) * 0.7;
  // the pull to the middle: strong enough that pieces of the graph not joined to the rest stay inside the drawing
  // rather than being pushed against its edges
  const GRAVITY = 0.02, REPEL = 0.012;
  function step() {
    for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) {
      const a = N[i], b = N[j]; let dx = a.x - b.x, dy = a.y - b.y; let d2 = dx * dx + dy * dy || 0.01;
      if (d2 > 90000) continue;
      const f = (k * k) / d2 * REPEL; dx *= f; dy *= f; a.vx += dx; a.vy += dy; b.vx -= dx; b.vy -= dy;
    }
    for (const e of E) { const dx = e.b.x - e.a.x, dy = e.b.y - e.a.y; const d = Math.hypot(dx, dy) || 1; const f = ((d - k * 0.8) / d) * 0.03; e.a.vx += dx * f; e.a.vy += dy * f; e.b.vx -= dx * f; e.b.vy -= dy * f; }
    for (const n of N) {
      if (n === drag) continue;
      n.vx += (W / 2 - n.x) * GRAVITY; n.vy += (H / 2 - n.y) * GRAVITY;
      n.x += n.vx * alpha; n.y += n.vy * alpha; n.vx *= 0.6; n.vy *= 0.6;
      n.x = Math.max(14, Math.min(W - 14, n.x)); n.y = Math.max(14, Math.min(H - 14, n.y));
    }
  }
  function paint() {
    E.forEach((e, i) => { const l = lines[i]; l.setAttribute("x1", e.a.x.toFixed(1)); l.setAttribute("y1", e.a.y.toFixed(1)); l.setAttribute("x2", e.b.x.toFixed(1)); l.setAttribute("y2", e.b.y.toFixed(1)); });
    N.forEach((n, i) => dots[i].setAttribute("transform", `translate(${n.x.toFixed(1)},${n.y.toFixed(1)})`));
  }
  function frame() { step(); paint(); alpha *= 0.985; if (alpha > 0.02 || drag) raf = requestAnimationFrame(frame); else raf = 0; }
  function heat(a) { alpha = Math.max(alpha, a); if (!raf) raf = requestAnimationFrame(frame); }
  if (reducedMotion()) { for (let i = 0; i < 300; i++) { step(); alpha *= 0.985; } paint(); } else heat(1);
  if (note) { const p = document.createElement("p"); p.className = "note qb-note"; p.textContent = note; host.appendChild(p); }
  return "graph";
}
