// The explorer: a folder (#area=<name>), a function (#fn=<index>), or, until something is chosen, a tour that walks
// from the most-called function outward. A trail keeps where you have been.
import { el, svg, clear, tip, fit, fmt, esc } from "../site/svg.js";
import { scene, reducedMotion } from "../site/scene.js";
import { G, F, fn, loadFull, hasFull, callers, callees, degree, src, areaIndex, areaShort, glabel, pill, atWidth, inCycle, termHref, ORDER } from "./data.js";
import { drawHood, rank, SIDE } from "./hood.js";

const gx = document.getElementById("gx");
const body = document.getElementById("gx-body");
const trailEl = document.getElementById("gx-trail");
const SECTIONS = new Set(["folders", "explore", "hotspots", "growth", "cycles", "main", ""]);
let view = null; // { kind, key, stop() }
let trail = [];
let lastHood = null;
let nav = 0; // which navigation is current, so a slow fetch never draws over a later choice

export function mountExplorer() {
  if (!gx) return;
  addEventListener("hashchange", () => route(true));
  route(false);
}

function parse() {
  const raw = location.hash.slice(1);
  let dec = raw;
  try { dec = decodeURIComponent(raw); } catch {}
  if (areaIndex(dec) >= 0) return { kind: "area", ai: areaIndex(dec), canon: `area=${encodeURIComponent(dec)}` };
  const q = new URLSearchParams(raw);
  if (q.has("fn")) { const i = +q.get("fn"); if (Number.isInteger(i) && i >= 0 && i < G.counts.functions) return { kind: "fn", i }; }
  if (q.has("area")) { const ai = areaIndex(q.get("area")); if (ai >= 0) return { kind: "area", ai, file: q.has("file") ? +q.get("file") : null }; }
  if (dec === "" || dec === "explore") return { kind: "tour" };
  if (SECTIONS.has(dec)) return { kind: "section" };
  return { kind: "section" };
}

function route(user) {
  const r = parse();
  if (r.kind === "section") { if (!view) showTour(); return; }
  if (r.canon) history.replaceState(null, "", `#${r.canon}`);
  if (r.kind === "tour") { showTour(); return; }
  if (user) bringIntoView();
  if (r.kind === "fn") showFn(r.i);
  else showArea(r.ai, r.file);
}

function bringIntoView() {
  const t = gx.getBoundingClientRect().top;
  if (t < -40 || t > innerHeight * 0.55) gx.scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" });
}

function leave() { view?.stop?.(); view = null; tip(null); }

// ---- the trail ----
function step(key, label, kind) {
  const k = trail.findIndex((t) => t.key === key);
  if (k >= 0) trail = trail.slice(0, k + 1);
  else { trail.push({ key, label, kind }); if (trail.length > 9) trail = trail.slice(-9); }
  drawTrail();
}
function drawTrail() {
  clear(trailEl);
  const ol = document.createElement("ol");
  const li0 = document.createElement("li");
  const b = document.createElement("button");
  b.type = "button"; b.className = "gx-home"; b.textContent = "Tour";
  b.addEventListener("click", () => { history.pushState(null, "", "#explore"); trail = []; showTour(); });
  li0.appendChild(b); ol.appendChild(li0);
  trail.forEach((t, k) => {
    const li = document.createElement("li");
    if (k === trail.length - 1) { li.setAttribute("aria-current", "location"); li.innerHTML = `<span class="gx-k ${t.kind}">${t.kind === "fn" ? "fn" : "folder"}</span> ${esc(t.label)}`; }
    else li.innerHTML = `<a href="#${t.key}"><span class="gx-k ${t.kind}">${t.kind === "fn" ? "fn" : "folder"}</span> ${esc(t.label)}</a>`;
    ol.appendChild(li);
  });
  trailEl.appendChild(ol);
}

function loadingNote(what) { clear(body); body.innerHTML = `<p class="note gx-wait">Fetching the table of ${fmt(G.counts.functions)} functions and ${fmt(G.counts.calls)} calls for ${esc(what)}…</p>`; }
function failed(e) { body.innerHTML = `<p class="note">Could not fetch the function table: ${esc(e.message)}</p>`; }

// ---- the tour ----
function showTour() {
  if (view?.kind === "tour") return;
  leave();
  nav++;
  trail = [];
  drawTrail();
  clear(body);
  const head = document.createElement("div");
  head.className = "gx-head";
  head.innerHTML = `<p class="kicker">Tour · ${fmt(G.tour.length)} steps</p><h3>From the most-called function outward</h3><p class="note">Each step moves to the neighbour with the most calls in and out that the tour has not visited yet; the ringed one is next. Click any function to stop the tour and open it.</p>`;
  body.appendChild(head);
  const host = document.createElement("div");
  host.className = "scene gx-tour";
  const fig = document.createElement("div");
  fig.className = "gx-hood-host";
  host.appendChild(fig);
  body.appendChild(host);
  let cur = 0, alive = true;
  const draw = (k, W) => {
    const s = G.tour[k];
    const nx = G.tour[k + 1]?.i ?? null;
    lastHood = drawHood(fig, W, { i: s.i, ins: s.ins, outs: s.outs, nIn: s.nIn, nOut: s.nOut, next: nx, label: `Tour step ${k + 1}: the neighbourhood of ${fn(s.i).label}` });
  };
  const sizer = atWidth(fig, (W) => { if (alive) draw(cur, W); });
  const steps = G.tour.map((s, k) => ({
    dwell: k === 0 ? 5200 : 4600,
    cap: caption(k),
    at() { if (!alive) return; cur = k; draw(k, Math.max(300, fig.clientWidth)); },
  }));
  const api = scene(host, { steps, dwell: 4600, loop: true });
  // held still, the tour shows where it starts: the most-called function
  if (reducedMotion()) api.go(0);
  // any click on the figure stops the tour where it is
  fig.addEventListener("pointerdown", () => { if (api.playing) host.querySelector(".scene-bar button")?.click(); });
  view = { kind: "tour", stop() { alive = false; api.pause(); sizer.stop(); host.remove(); } };
}

function caption(k) {
  const s = G.tour[k], f = fn(s.i), prev = k ? fn(G.tour[k - 1].i) : null;
  const nx = G.tour[k + 1] ? fn(G.tour[k + 1].i) : null;
  const how = prev ? (G.tour[k - 1].outs.includes(s.i) ? `<code>${esc(prev.label)}</code> calls it. ` : `It calls <code>${esc(prev.label)}</code>. `) : "The most-called function in ontosys. ";
  return `<b>${k + 1}. <a href="#fn=${s.i}"><code>${esc(f.label)}</code></a></b> in <code>${esc(f.path)}</code>, lines ${f.sl}–${f.el}. ${how}${fmt(s.nIn)} caller${s.nIn === 1 ? "" : "s"}, ${fmt(s.nOut)} callee${s.nOut === 1 ? "" : "s"}, cognitive complexity ${fmt(f.cg)}, growth ${glabel(f.lo)} … ${f.up ? glabel(f.up) : "no upper bound stated"}.${nx ? ` Next: <code>${esc(nx.label)}</code>.` : " The tour starts again."}`;
}

// ---- a function ----
async function showFn(i) {
  const from = lastHood && lastHood.pos(i) && view ? { ...lastHood.pos(i) } : null;
  leave();
  const me = ++nav;
  if (!hasFull()) { loadingNote("this function"); try { await loadFull(); } catch (e) { failed(e); return; } }
  if (me !== nav) return;
  const f = fn(i);
  if (!f) return;
  step(`fn=${i}`, f.label, "fn");
  clear(body);
  const ins = rank(callers(i), degree, (j) => fn(j).label);
  const outs = rank(callees(i), degree, (j) => fn(j).label);
  const a = G.areas[f.area];
  const cyc = inCycle(i);
  const ment = G.mentioned[i];
  const head = document.createElement("div");
  head.className = "gx-head";
  head.innerHTML = `<p class="kicker">Function · folder <a href="#area=${encodeURIComponent(a.area)}">${esc(a.short)}</a> · ${esc(f.lang)}</p>
    <h3 class="gx-title"><code>${esc(f.label)}</code></h3>
    <p class="gx-src-line"><a href="${src(f)}" rel="noopener"><code>${esc(f.path)}</code>, lines ${f.sl}–${f.el}, at ${esc(G.pin.tag)}</a> <span class="note">on GitHub</span></p>`;
  body.appendChild(head);
  const fig = document.createElement("figure");
  fig.className = "scene gx-hood";
  const hostSvg = document.createElement("div");
  hostSvg.className = "gx-hood-host";
  fig.appendChild(hostSvg);
  const cap = document.createElement("figcaption");
  cap.className = "scene-cap";
  cap.innerHTML = `Callers on the left, callees on the right${ins.length > SIDE || outs.length > SIDE ? `, the ${SIDE} with the most calls of their own on each side (every one is listed below)` : ""}. Teal edges are calls in, violet calls out; a neighbour in another folder names it, and the strip on each is the worst case it states. Click one to move there.`;
  fig.appendChild(cap);
  body.appendChild(fig);
  let first = true;
  const sizer = atWidth(hostSvg, (W) => { lastHood = drawHood(hostSvg, W, { i, ins: ins.slice(0, SIDE), outs: outs.slice(0, SIDE), nIn: ins.length, nOut: outs.length, from: first ? from : null }); first = false; });

  const cols = document.createElement("div");
  cols.className = "gx-fn-cols";
  cols.innerHTML = `<div><h4>Measures</h4><dl class="gx-metrics">${metricRows(f)}</dl></div>
    <div><h4>Growth estimate</h4>${growthText(f)}
      ${cyc != null ? `<p class="callout">It is in a <a href="${termHref("CallCycle")}">call cycle</a> of ${fmt(G.cycles[cyc].m.length)} functions: ${G.cycles[cyc].m.filter((j) => j !== i).map((j) => `<a href="#fn=${j}"><code>${esc(fn(j).label)}</code></a>`).join(", ")}. A call into its own cycle leaves the bound unknown (<a href="${termHref("CyclicCall")}"><code>CyclicCall</code></a>). <a href="#cycles">The rings</a>.</p>` : ""}
      ${ment ? `<p class="note">The repository's documents name it ${ment === 1 ? "once" : `${fmt(ment)} times`} (read with <code>--narratives</code>: each mention links to exactly one function in scope).</p>` : ""}
    </div>`;
  body.appendChild(cols);
  const lists = document.createElement("div");
  lists.className = "gx-lists";
  const chips = (list) => list.map((j) => { const g = fn(j); return `<a class="chip gx-chip" href="#fn=${j}" title="${esc(g.path)}:${g.sl}"><code>${esc(g.label)}</code></a>`; }).join("");
  lists.innerHTML = `<div><h4>Every caller <small>${fmt(ins.length)}</small></h4><p class="gx-chips">${ins.length ? chips(ins) : '<span class="note">None in the repository.</span>'}</p></div>
    <div><h4>Every callee <small>${fmt(outs.length)}</small></h4><p class="gx-chips">${outs.length ? chips(outs) : '<span class="note">None in the repository.</span>'}</p></div>`;
  body.appendChild(lists);
  bars(cols);
  view = { kind: "fn", key: i, stop() { sizer.stop(); } };
}

// where a function stands among all of them, for each measure: how many state more
let sorted = null;
function standing(k, v) {
  if (!sorted) sorted = {};
  if (!sorted[k]) { const col = []; for (let i = 0; i < G.counts.functions; i++) { const x = fn(i)[k]; if (x != null) col.push(x); } sorted[k] = col.sort((p, q) => p - q); }
  const col = sorted[k];
  let lo = 0, hi = col.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (col[m] <= v) lo = m + 1; else hi = m; }
  return { more: col.length - lo, of: col.length, max: col[col.length - 1] };
}
function metricRows(f) {
  const M = [["cy", "cyclomatic"], ["cg", "cognitive"], ["fi", "fan-in"], ["fo", "fan-out"], ["lc", "loops"], ["ml", "loop nesting"], ["tld", "loop depth through calls"], ["mn", "nesting"], ["st", "statements"], ["xc", "external calls"], ["sc", "calls to itself"]];
  return M.map(([k, name]) => {
    const t = G.terms[k];
    const v = f[k];
    if (v == null) return `<dt><a href="${termHref(t[0])}" title="${esc(t[2])}">${esc(name)}</a></dt><dd><span class="note">not stated: ${k === "tld" ? "recursion, a call cycle or an indirect call on the way" : "absent"}</span></dd>`;
    const p = standing(k, v);
    const top = (p.more + 1) / p.of;
    const pct = top * 100;
    const say = v === 0 ? "" : p.more === 0 ? "the most" : top <= 0.5 ? `top ${pct < 0.95 ? pct.toFixed(1) : Math.round(pct)}%` : "";
    return `<dt><a href="${termHref(t[0])}" title="${esc(t[2])}">${esc(name)}</a></dt><dd><b class="num">${fmt(v)}</b><span class="gx-pbar" title="${fmt(p.more)} of ${fmt(p.of)} functions state more; the most is ${fmt(p.max)}"><i data-w="${((v / Math.max(1, p.max)) * 100).toFixed(1)}"></i></span><small>${say}</small></dd>`;
  }).join("");
}
function growthText(f) {
  const lo = glabel(f.lo), up = f.up ? glabel(f.up) : null;
  const basis = G.terms.basis;
  let s = `<p class="gx-growth">${pill(f.lo, f.up)}</p>`;
  if (up && f.lo === f.up) s += `<p>On every path and at worst its work grows as <b>${up}</b>: the two bounds meet (Θ).</p>`;
  else if (up) s += `<p>On every path its work grows as <b>${lo}</b>; at worst as <b>${up}</b>${f.deg != null ? ` (degree ${fmt(f.deg)} before rounding)` : ""}.</p>`;
  else s += `<p>On every path its work grows as <b>${lo}</b>. No upper bound is stated: something in its body is unknown, and the graph names each such thing as a <a href="${termHref("Blocker")}">blocker</a> of its estimate (<a href="#growth">the blockers across ontosys</a>).</p>`;
  s += `<p class="note"><a href="${termHref("basis")}">basis</a>: <code>${esc(f.basis || "none")}</code>. ${esc(basis[2])}</p>`;
  return s;
}
function bars(root) {
  requestAnimationFrame(() => root.querySelectorAll("[data-w]").forEach((b, k) => setTimeout(() => { b.style.width = `${Math.max(1.5, +b.dataset.w)}%`; }, 20 * k)));
}

// ---- a folder ----
const COLS = [
  ["label", "Function", "s"], ["file", "File : lines", "s"], ["cy", "Cyclo.", "n", "cy"], ["cg", "Cogn.", "n", "cg"], ["fi", "Fan-in", "n", "fi"], ["fo", "Fan-out", "n", "fo"],
  ["lc", "Loops", "n", "lc"], ["tld", "Loop depth", "n", "tld"], ["up", "Growth", "g", "up"], ["basis", "Basis", "s", "basis"],
];
async function showArea(ai, fileSel) {
  leave();
  const me = ++nav;
  if (!hasFull()) { loadingNote("this folder"); try { await loadFull(); } catch (e) { failed(e); return; } }
  const { byArea, calls } = await loadFull();
  if (me !== nav) return;
  const a = G.areas[ai];
  step(`area=${encodeURIComponent(a.area)}`, a.short, "area");
  clear(body);
  const mine = byArea[ai];
  const outF = G.flows.filter((f) => f[0] === ai).sort((p, q) => q[2] - p[2]);
  const inF = G.flows.filter((f) => f[1] === ai).sort((p, q) => q[2] - p[2]);
  const fmax = Math.max(1, ...outF.map((f) => f[2]), ...inF.map((f) => f[2]));
  const head = document.createElement("div");
  head.className = "gx-head";
  head.innerHTML = `<p class="kicker">Folder · ${esc(a.langs.join(", "))}</p><h3 class="gx-title"><code>${esc(a.area)}</code></h3>
    <div class="stats gx-stats">
      <div class="stat"><b>${fmt(a.fns)}</b><span>functions</span></div><div class="stat"><b>${fmt(a.files)}</b><span>files</span></div>
      <div class="stat"><b>${fmt(a.internal)}</b><span>calls inside</span></div><div class="stat"><b>${fmt(a.out)}</b><span>calls out</span></div>
      <div class="stat"><b>${fmt(a.in)}</b><span>calls in</span></div><div class="stat"><b>${fmt(a.cg)}</b><span>cognitive, summed</span></div>
      <div class="stat"><b>${fmt(a.bounded)}</b><span>state an upper bound</span></div><div class="stat"><b class="gx-worst">${a.worst ? `<span class="gc ${a.worst}">${glabel(a.worst)}</span>` : '<span class="gc none">none</span>'}</b><span>worst stated</span></div>
    </div>`;
  body.appendChild(head);
  const row = document.createElement("div");
  row.className = "gx-fold";
  const mini = document.createElement("figure");
  mini.className = "scene gx-mini";
  const miniHost = document.createElement("div");
  mini.appendChild(miniHost);
  const lay = G.layouts[ai];
  const miniCap = document.createElement("figcaption");
  miniCap.className = "scene-cap";
  miniCap.innerHTML = `${lay.shown.length < lay.n ? `${fmt(lay.shown.length)} of its ${fmt(lay.n)} functions: the one with the most calls inside the folder, then, one at a time, the one with the most calls into those already drawn.` : `Its ${fmt(lay.n)} functions.`} Each is as large as its cognitive complexity and coloured by its stated worst case (teal outline: none stated). Point at one to see its calls; click to open it.`;
  mini.appendChild(miniCap);
  row.appendChild(mini);
  const part = document.createElement("div");
  part.className = "gx-partners";
  const plist = (list, dir) => list.length ? `<ul>${list.map((f) => { const other = dir === "out" ? f[1] : f[0]; return `<li><a href="#area=${encodeURIComponent(G.areas[other].area)}"><span>${dir === "out" ? "→" : "←"} ${esc(G.areas[other].short)}</span><b class="num">${fmt(f[2])}</b><i class="gx-fbar ${dir}" data-w="${((f[2] / fmax) * 100).toFixed(1)}"></i></a></li>`; }).join("")}</ul>` : `<p class="note">${dir === "out" ? "It calls no other folder." : "No other folder calls it."}</p>`;
  part.innerHTML = `<h4>Calls out to</h4>${plist(outF, "out")}<h4>Calls in from</h4>${plist(inF, "in")}`;
  row.appendChild(part);
  body.appendChild(row);
  const sizer = atWidth(miniHost, (W) => drawMini(miniHost, W, ai, calls));
  bars(part);

  // the table
  const tools = document.createElement("div");
  tools.className = "ctrl gx-tools";
  const files = G.files.map((f, k) => [k, f]).filter(([, f]) => f[1] === ai).sort((p, q) => (p[1][0] < q[1][0] ? -1 : 1));
  tools.innerHTML = `<label>Find <input type="search" id="gx-find" placeholder="a function's name" autocomplete="off"></label>
    <label>File <select id="gx-file"><option value="">every file (${fmt(files.length)})</option>${files.map(([k, f]) => `<option value="${k}"${fileSel === k ? " selected" : ""}>${esc(f[0].replace(a.area + "/", ""))} (${fmt(f[3])})</option>`).join("")}</select></label>
    <span class="note" id="gx-count" role="status"></span>`;
  body.appendChild(tools);
  const wrap = document.createElement("div");
  wrap.className = "tbl-wrap gx-tbl-wrap";
  const table = document.createElement("table");
  table.className = "tbl gx-tbl";
  wrap.appendChild(table);
  body.appendChild(wrap);
  const more = document.createElement("button");
  more.type = "button"; more.className = "btn ghost small gx-more";
  body.appendChild(more);
  const state = { key: "cg", dir: -1, limit: 100, find: "", file: fileSel ?? null };
  const find = tools.querySelector("#gx-find"), fileEl = tools.querySelector("#gx-file"), count = tools.querySelector("#gx-count");
  find.addEventListener("input", () => { state.find = find.value.trim().toLowerCase(); state.limit = 100; render(); });
  fileEl.addEventListener("change", () => { state.file = fileEl.value === "" ? null : +fileEl.value; state.limit = 100; render(); });
  more.addEventListener("click", () => { state.limit = Infinity; render(); });
  const objs = mine.map((i) => fn(i));
  function render() {
    const list = objs.filter((f) => (state.file == null || f.file === state.file) && (!state.find || f.label.toLowerCase().includes(state.find)));
    const k = state.key;
    const val = (f) => (k === "file" ? `${f.path}\u0000${String(f.sl).padStart(6, "0")}` : k === "up" ? (f.up ? ORDER.indexOf(f.up) : -1) * 10 + ORDER.indexOf(f.lo) : f[k]);
    list.sort((p, q) => { const x = val(p), y = val(q); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (x < y ? -1 : x > y ? 1 : 0) * state.dir || p.i - q.i; });
    const shown = list.slice(0, state.limit);
    table.innerHTML = `<thead><tr>${COLS.map(([key, name, type, t]) => `<th class="${type === "n" ? "r" : ""}" aria-sort="${key === state.key ? (state.dir < 0 ? "descending" : "ascending") : "none"}"><button type="button" data-k="${key}"${t ? ` title="${esc(G.terms[t][1])}: ${esc(G.terms[t][2])}"` : ""}>${esc(name)}<span class="gx-arrow">${key === state.key ? (state.dir < 0 ? "▼" : "▲") : ""}</span></button></th>`).join("")}</tr></thead>
      <tbody>${shown.length ? "" : `<tr><td colspan="${COLS.length}" class="note">No function of this folder matches.</td></tr>`}${shown.map((f) => `<tr><td><a href="#fn=${f.i}"><code>${esc(f.label)}</code></a></td><td><a class="gx-src" href="${src(f)}" rel="noopener">${esc(f.path.split("/").pop())}:${f.sl}–${f.el}</a></td><td class="r">${fmt(f.cy)}</td><td class="r">${fmt(f.cg)}</td><td class="r">${fmt(f.fi)}</td><td class="r">${fmt(f.fo)}</td><td class="r">${fmt(f.lc)}</td><td class="r">${f.tld == null ? '<span class="note">–</span>' : fmt(f.tld)}</td><td>${pill(f.lo, f.up)}</td><td><small>${esc(f.basis || "")}</small></td></tr>`).join("")}</tbody>`;
    table.querySelectorAll("th button").forEach((b) => b.addEventListener("click", () => { const kk = b.dataset.k; if (state.key === kk) state.dir = -state.dir; else { state.key = kk; state.dir = kk === "label" || kk === "file" ? 1 : -1; } render(); table.querySelector(`th button[data-k="${kk}"]`)?.focus(); }));
    count.textContent = `${fmt(list.length)} function${list.length === 1 ? "" : "s"}${list.length > shown.length ? `, ${fmt(shown.length)} shown` : ""}`;
    more.hidden = list.length <= shown.length;
    more.textContent = `Show all ${fmt(list.length)}`;
  }
  render();
  view = { kind: "area", key: ai, stop() { sizer.stop(); } };
}

// the folder's own call graph: the functions with the most calls inside it, where tools/pages/graph.mjs laid them out
function drawMini(host, W, ai, calls) {
  clear(host);
  const [LW, LH] = G.layoutBox;
  const narrow = W < 560;
  const s = svg(LW, LH, `The call graph inside ${G.areas[ai].area}: its most connected functions and the calls between them`, host);
  s.classList.add("gx-mini-svg");
  if (narrow) s.classList.add("narrow");
  const shown = G.layouts[ai].shown;
  const at = new Map(shown.map(([i, x, y]) => [i, [x, y]]));
  const eg = el("g", {}, s), ng = el("g", {}, s), lg = el("g", {}, s);
  const anim = !reducedMotion();
  const edges = [];
  for (const [a, b] of calls) {
    if (!at.has(a) || !at.has(b)) continue;
    const [x1, y1] = at.get(a), [x2, y2] = at.get(b);
    const mx = (x1 + x2) / 2 - (y2 - y1) * 0.18, my = (y1 + y2) / 2 + (x2 - x1) * 0.18;
    const p = el("path", { d: `M${x1},${y1} Q${mx},${my} ${x2},${y2}`, class: "gx-me", pathLength: 1 }, eg);
    if (anim) { p.classList.add("draw"); p.style.animationDelay = `${(edges.length % 40) * 25}ms`; }
    edges.push({ a, b, p });
  }
  const degIn = new Map();
  for (const e of edges) { degIn.set(e.a, (degIn.get(e.a) || 0) + 1); degIn.set(e.b, (degIn.get(e.b) || 0) + 1); }
  // names for the most connected, where they fit without covering another name
  const cw = narrow ? 11.6 : 6.7, chh = narrow ? 20 : 12, boxes = [], place = new Map();
  for (const [i, x, y] of [...shown].sort((p, q) => (degIn.get(q[0]) || 0) - (degIn.get(p[0]) || 0)).slice(0, narrow ? 10 : 20)) {
    const f = fn(i), r = Math.min(16, 3.5 + Math.sqrt(f.cg || 0) * 1.1), text = fit(f.label, 22), w = text.length * cw;
    for (const side of [1, -1]) {
      const bx = side > 0 ? x + r + 3 : x - r - 3 - w, b = [bx, y - chh * 0.75, w, chh];
      if (bx < 0 || bx + w > LW) continue;
      if (boxes.some((o) => b[0] < o[0] + o[2] && o[0] < b[0] + b[2] && b[1] < o[1] + o[3] && o[1] < b[1] + b[3])) continue;
      boxes.push(b); place.set(i, side); break;
    }
  }
  shown.forEach(([i, x, y], k) => {
    const f = fn(i);
    const r = Math.min(16, 3.5 + Math.sqrt(f.cg || 0) * 1.1);
    const a = el("a", { href: `#fn=${i}`, class: "gx-mn", "aria-label": `${f.label}, cognitive ${f.cg}` }, ng);
    if (anim) { a.classList.add("enter"); a.style.animationDelay = `${k * 14}ms`; }
    el("circle", { cx: x, cy: y, r, class: `gx-mc ${f.up ? `gf-${f.up} up` : ""}` }, a);
    const side = place.get(i) || 1;
    const t = el("text", { x: side > 0 ? x + r + 3 : x - r - 3, y: y + 4, class: `t m gx-ml${side < 0 ? " e2" : ""}${place.has(i) ? "" : " hide"}`, text: fit(f.label, 22) }, lg);
    const html = `<b>${esc(f.label)}</b><br><code>${esc(f.path)}:${f.sl}–${f.el}</code><br>cognitive ${fmt(f.cg)} · fan-in ${fmt(f.fi)} · fan-out ${fmt(f.fo)}<br>growth ${glabel(f.lo)} … ${f.up ? glabel(f.up) : "no bound stated"}`;
    const hi = (on) => { t.classList.toggle("on", on); a.classList.toggle("on", on); for (const e of edges) { const m = e.a === i || e.b === i; e.p.classList.toggle("out", on && e.a === i); e.p.classList.toggle("in", on && e.b === i); e.p.classList.toggle("dim", on && !m); } };
    a.addEventListener("pointermove", (e) => { hi(true); tip(html, e.clientX, e.clientY); });
    a.addEventListener("pointerleave", () => { hi(false); tip(null); });
    a.addEventListener("focus", () => hi(true));
    a.addEventListener("blur", () => hi(false));
  });
}
