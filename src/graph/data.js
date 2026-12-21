// What /graph/ knows: the summary written when the site was built (src/data/gen/graph.json, from tools/pages/graph.mjs),
// and, once a folder or a function is opened, the whole table of ontosys's own functions and the calls between them
// (public/data/self/), fetched once.
import G from "../data/gen/graph.json";

export { G };
export const F = Object.fromEntries(G.fields.map((k, i) => [k, i]));
const LABEL = { O1: "O(1)", OLogN: "O(log n)", ON: "O(n)", ONLogN: "O(n log n)", ON2: "O(n²)", ON3: "O(n³)", ONK: "O(nᵏ)", OExp: "O(bⁿ)" };
export const glabel = (g) => (g ? LABEL[g] || g : "none");
export const ORDER = Object.keys(LABEL);

let full = null, loading = null;
export const hasFull = () => !!full;

// the full table: rows, and who calls whom, both ways
export function loadFull() {
  if (full) return Promise.resolve(full);
  if (loading) return loading;
  loading = Promise.all([fetch("/data/self/functions.json").then(ok), fetch("/data/self/calls.json").then(ok)]).then(([fns, calls]) => {
    const rows = fns.rows;
    const ins = rows.map(() => []), outs = rows.map(() => []);
    for (const [a, b] of calls) { outs[a].push(b); ins[b].push(a); }
    const byArea = G.areas.map(() => []);
    rows.forEach((r, i) => byArea[G.files[r[F.file]][1]].push(i));
    full = { rows, calls, ins, outs, byArea };
    return full;
  });
  loading.catch(() => { loading = null; });
  return loading;
}
function ok(r) { if (!r.ok) throw new Error(`${r.url}: ${r.status}`); return r.json(); }

// one function as an object, from the full table or from the summary's rows
export function fn(i) {
  const r = full ? full.rows[i] : G.brief[i];
  if (!r) return null;
  const o = { i };
  for (const k in F) o[k] = r[F[k]];
  o.path = G.files[o.file][0];
  o.area = G.files[o.file][1];
  o.lang = G.files[o.file][2];
  return o;
}
export const callers = (i) => (full ? full.ins[i] : null);
export const callees = (i) => (full ? full.outs[i] : null);
export const degree = (i) => (full ? full.ins[i].length + full.outs[i].length : (fn(i)?.fi || 0) + (fn(i)?.fo || 0));

export const src = (f) => `${G.pin.repo}/blob/${G.pin.tag}/${f.path}#L${f.sl}-L${f.el}`;
export const areaName = (ai) => G.areas[ai]?.area;
export const areaShort = (ai) => G.areas[ai]?.short;
export const areaIndex = (name) => G.areas.findIndex((a) => a.area === name);
export const fileShort = (p) => p.split("/").pop();
export const termHref = (t) => `/ns/code/#${t}`;

// the cycle a function is in, if any
const cycleOf = new Map();
G.cycles.forEach((c, k) => c.m.forEach((i) => cycleOf.set(i, k)));
export const inCycle = (i) => cycleOf.get(i);

export function pill(lo, up) {
  const a = `<span class="gc ${lo || "none"}">${glabel(lo)}</span>`;
  const b = up ? `<span class="gc ${up}">${glabel(up)}</span>` : `<span class="gc none">no bound</span>`;
  return `<span class="gpair">${a}<span class="gdots">…</span>${b}</span>`;
}

// draw at the width the figure has on screen, so text stays the size it was written at; draw again when that changes
export function atWidth(host, draw, min = 300) {
  let last = 0, t = null;
  const run = () => { const w = Math.max(min, Math.round(host.clientWidth)); if (Math.abs(w - last) < 16) return; last = w; draw(w); };
  run();
  const ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(run, 120); });
  ro.observe(host);
  return { redraw: () => { last = 0; run(); }, stop: () => { clearTimeout(t); ro.disconnect(); } };
}
