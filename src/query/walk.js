// An answer that relates things (a CONSTRUCT of calls, or rows that pair IRIs), drawn the way the home page explains
// rather than as a cloud of dots and lines. "Walk it" puts one thing in the middle, what leads to it on the left and
// what it leads to on the right, and walks along the edges by itself until you pick a name. "Between folders" adds
// the edges up by where the code lives, as bands from one folder to another. Each colour is a folder of the code
// (or, for what is not code, a kind), the same in both views.
import { el, svg, clear, fit, tip, esc, fmt } from "../site/svg.js";
import { shorten, termHref } from "../os/client.js";
import { reducedMotion } from "../site/scene.js";
import { SHAPE, pathOf } from "../site/shapes.js";

const KIND = { xsym: "outside the repository", fn: "functions", file: "files", field: "fields", method: "methods", value: "values", term: "vocabulary terms", other: "other things" };
// each kind of thing its own shape, as in the home page's field
const SHAPE_OF = { fn: SHAPE.hexagon, method: SHAPE.pentagon, xsym: SHAPE.triangle, struct: SHAPE.square, class: SHAPE.square, type: SHAPE.square, trait: SHAPE.square, interface: SHAPE.square, enum: SHAPE.square, field: SHAPE.diamond, file: SHAPE.circle, term: SHAPE.circle, value: SHAPE.segment };
export const shapeOf = (n) => SHAPE_OF[n.kind] || SHAPE.circle;
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const dec = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
let uid = 0;

// what an IRI names, and where it lives: ontosys writes code as …/file/<path>/<kind>/<name>[/<kind>/<name>]
export function about(t) {
  if (t.type !== "iri") return { name: String(t.value), kind: "value", file: "" };
  const v = t.value;
  let m = /\/project\/[^/]+\/file\/(.+)$/.exec(v);
  if (m) {
    const segs = m[1].split("/").map(dec);
    let i = segs.findIndex((s) => /\.[A-Za-z0-9]{1,8}$/.test(s));
    if (i < 0) i = segs.length - 1;
    const rest = segs.slice(i + 1);
    const file = segs.slice(0, i + 1).join("/");
    if (!rest.length) return { name: t.label || segs[i], kind: "file", file };
    return { name: t.label || rest.filter((_, k) => k % 2 === 1).join("."), kind: rest[rest.length - 2] || rest[0], file };
  }
  m = /^https:\/\/ontosys\.io\/id\/[^/]+\/([^/]+)\/(.+)$/.exec(v);
  if (m) return { name: t.label || dec(m[2]), kind: m[1], file: "" };
  if (termHref(v)) return { name: t.label || shorten(v), kind: "term", file: "", href: termHref(v) };
  return { name: t.label || shorten(v).replace(/^…\//, ""), kind: "other", file: "" };
}
const predName = (p) => (p.label || shorten(p.value)).replace(/^code:/, "");

// colour by folder: the folders every file shares say nothing, so group by the first one that differs, and go deeper
// while a single group would hold them all; seven groups get a colour, the rest are "elsewhere"
function groups(N) {
  const code = N.filter((n) => n.file);
  const kindOf = (n) => KIND[n.kind] || n.kind;
  let keyOf = kindOf;
  if (code.length && code.length >= N.length * 0.5) {
    const paths = code.map((n) => n.file.split("/"));
    let c = 0;
    while (paths.every((p) => p.length > c + 1 && p[c] === paths[0][c])) c++;
    const keyAt = (p, L) => { const l = Math.min(L, p.length - 1); return p.slice(Math.min(c, l), l + 1).join("/") + (p.length > l + 1 ? "/" : ""); };
    let L = c;
    while (L < 12 && new Set(paths.map((p) => keyAt(p, L))).size === 1 && paths.some((p) => p.length > L + 1)) L++;
    keyOf = (n) => (n.file ? keyAt(n.file.split("/"), L) : kindOf(n));
  }
  const count = new Map();
  for (const n of N) { n.gk = keyOf(n); count.set(n.gk, (count.get(n.gk) || 0) + 1); }
  const ranked = [...count].sort((a, b) => b[1] - a[1]);
  const top = ranked.slice(0, ranked.length > 8 ? 7 : 8);
  const G = top.map(([name, n], i) => ({ name, n, i }));
  if (ranked.length > 8) G.push({ name: "elsewhere", n: ranked.slice(7).reduce((a, r) => a + r[1], 0), i: 7 });
  const at = new Map(top.map(([k], i) => [k, i]));
  for (const n of N) n.g = at.has(n.gk) ? at.get(n.gk) : 7;
  return G;
}

export function relations(host, triples) {
  const nodes = new Map(), preds = new Set();
  const node = (t) => { const k = `${t.type}:${t.value}`; let n = nodes.get(k); if (!n) nodes.set(k, (n = { t, ...about(t), out: new Map(), in: new Map() })); return n; };
  let edges = 0;
  for (const [s, p, o] of triples) {
    const a = node(s), b = node(o), pr = predName(p);
    preds.add(pr);
    if (!a.out.has(b)) { a.out.set(b, pr); b.in.set(a, pr); edges++; }
  }
  const N = [...nodes.values()];
  for (const n of N) { n.deg = n.in.size + n.out.size; n.self = n.out.has(n); }
  const G = groups(N);
  const calls = preds.size === 1 && preds.has("calls");
  const many = preds.size > 1;
  const id = `wk${++uid}`;
  const kc = new Map();
  for (const n of N) kc.set(n.kind, (kc.get(n.kind) || 0) + 1);
  const kinds = [...kc].sort((a, b) => b[1] - a[1]);

  // the flow is worth drawing when the edges run between at least two pairs of groups
  const M = new Map();
  for (const a of N) for (const b of a.out.keys()) { const k = `${a.g}>${b.g}`; M.set(k, (M.get(k) || 0) + 1); }
  const canFlow = G.length > 1 && M.size > 1;

  const box = document.createElement("div");
  box.className = "wk";
  box.innerHTML = `<div class="wk-bar">
    <div class="wk-tabs" role="tablist" aria-label="How to draw it"><button type="button" role="tab" aria-selected="true" data-v="walk">Walk it</button>${canFlow ? `<button type="button" role="tab" aria-selected="false" data-v="flow">Between ${G.some((g) => g.name.endsWith("/")) ? "folders" : "groups"}</button>` : ""}</div>
    <button type="button" class="btn small ghost wk-play" aria-pressed="false">Pause</button>
    <label class="wk-find"><span class="sr-only">Walk to a name</span><input type="search" list="${id}-names" placeholder="walk to a name…" autocomplete="off" spellcheck="false"></label>
    <datalist id="${id}-names"></datalist>
    <span class="wk-size">${fmt(N.length)} things, ${fmt(edges)} edges</span>
  </div>
  <p class="wk-cap" aria-live="polite"></p>
  <div class="wk-fig"></div>
  <div class="wk-legend">${G.map((g) => `<span class="cg${g.i}" data-g="${g.i}"><i></i>${esc(g.name)} <small>${fmt(g.n)}</small></span>`).join("")}</div>
  <div class="wk-kinds">${kinds.map(([k, c]) => `<span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="${pathOf(shapeOf({ kind: k }), shapeOf({ kind: k }), 0, 10, 10, 7)}"/></svg>${esc(KIND[k] || k)} <small>${fmt(c)}</small></span>`).join("")}</div>
  <p class="wk-trail"></p>`;
  host.appendChild(box);
  const fig = box.querySelector(".wk-fig"), cap = box.querySelector(".wk-cap"), trailEl = box.querySelector(".wk-trail");
  const play = box.querySelector(".wk-play"), find = box.querySelector(".wk-find input");
  const byName = new Map();
  for (const n of [...N].sort((a, b) => b.deg - a.deg)) if (!byName.has(n.name)) byName.set(n.name, n);
  box.querySelector("datalist").innerHTML = [...byName.keys()].slice(0, 2000).map((k) => `<option value="${esc(k)}"></option>`).join("");

  let lastShape = null;
  let view = "walk", focus = null, trail = [], pages = [0, 0], scene = null, centres = new Map();
  let playing = false, userTook = false, timer = null, seen = false;
  const hubs = [...N].sort((a, b) => b.deg - a.deg || a.name.localeCompare(b.name)).slice(0, 14);
  const width = () => Math.max(320, Math.min(1000, Math.round(fig.clientWidth || host.clientWidth || 900)));
  const where = (n) => n.file || KIND[n.kind] || n.kind;
  const sides = (n) => [n.in, n.out].map((m) => [...m.keys()].filter((x) => x !== n).sort((a, b) => b.deg - a.deg || a.name.localeCompare(b.name)));
  const ptip = (n) => `<b>${esc(n.name)}</b><br><small>${esc(where(n))}</small><br>${calls ? `called by ${fmt(n.in.size)}, calls ${fmt(n.out.size)}` : `${fmt(n.in.size)} in, ${fmt(n.out.size)} out`}`;

  function say() {
    if (view === "flow") { cap.innerHTML = `Every edge of the answer, added up by where its two ends live: a band from one ${G.some((g) => g.name.endsWith("/")) ? "folder" : "group"} to another is as thick as the edges between them. Point at a band for the pairs; click it to walk from there.`; return; }
    const [L, R] = sides(focus);
    const counts = calls ? `called by ${fmt(L.length)}${focus.self ? " and by itself" : ""}, calls ${fmt(R.length)}` : `${fmt(L.length)} lead here, it leads to ${fmt(R.length)}`;
    cap.innerHTML = `<b>${esc(focus.name)}</b> <span class="muted">${esc(where(focus))}</span>: ${counts}. ${playing ? "Walking by itself, along the edges; pick any name to walk there yourself." : "Pick any name to walk there."}`;
  }
  function trailSay() {
    trailEl.innerHTML = trail.length > 1 ? `Walked: ${trail.slice(-8).map((n, i, a) => (i === a.length - 1 ? `<b>${esc(n.name)}</b>` : `<button type="button" data-k="${trail.length - a.length + i}">${esc(n.name)}</button>`)).join(" › ")}` : "";
  }

  // ---- walk it ----
  function item(parent, n, x, y, w, h, side, i, pr) {
    const g = el("g", { class: `wk-item cg${n.g}`, tabindex: 0, role: "button", "aria-label": `Walk to ${n.name}` }, parent);
    el("rect", { class: "bg", x, y, width: w, height: h, rx: 8 }, g);
    el("path", { class: "sh", d: pathOf(shapeOf(n), shapeOf(n), 0, x + 15, y + h / 2, 7) }, g);
    const right = `${many && pr ? pr + " · " : ""}${fmt(n.deg)}`;
    el("text", { x: x + 29, y: y + h / 2 + 4.5, text: fit(n.name, Math.max(6, Math.floor((w - 40 - right.length * 6.5) / 7.1))) }, g);
    el("text", { class: "d", x: x + w - 8, y: y + h / 2 + 4, "text-anchor": "end", text: right }, g);
    const go = () => { take(); walk(n, { x: x + w / 2, y: y + h / 2 }); };
    g.addEventListener("click", go);
    g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
    g.addEventListener("pointermove", (e) => tip(ptip(n), e.clientX, e.clientY));
    g.addEventListener("pointerleave", () => tip(null));
    centres.set(n, { x: x + w / 2, y: y + h / 2 });
    enter(g, side === "L" ? -18 : side === "R" ? 18 : 0, side === "T" ? -12 : side === "B" ? 12 : 0, i);
    return g;
  }
  function more(parent, k, x, y, w, h, s, i) {
    const g = el("g", { class: "wk-item wk-more", tabindex: 0, role: "button", "aria-label": `${k} more` }, parent);
    el("rect", { class: "bg", x, y, width: w, height: h, rx: 8 }, g);
    el("text", { x: x + w / 2, y: y + h / 2 + 4.5, "text-anchor": "middle", text: `+${fmt(k)} more · next` }, g);
    const go = () => { take(); pages[s]++; draw(null); };
    g.addEventListener("click", go);
    g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
    enter(g, 0, 0, i);
  }
  function link(parent, d, n, i) {
    const p = el("path", { class: `wk-link cg${n.g}`, d, pathLength: 1 }, parent);
    // something travels along it, as a call would: once the link has drawn, then again and again
    if (!reducedMotion() && i < 8) {
      const s = parent.ownerSVGElement, at = (s.getCurrentTime ? s.getCurrentTime() : 0) + 0.9 + i * 0.22;
      const dot = el("circle", { class: `wk-pulse cg${n.g}`, r: 2.6, opacity: 0 }, parent);
      const dur = `${(2.2 + (i % 3) * 0.35).toFixed(2)}s`;
      el("animateMotion", { path: d, dur, begin: `${at.toFixed(2)}s`, repeatCount: "indefinite", calcMode: "spline", keyPoints: "0;1", keyTimes: "0;1", keySplines: ".4 0 .2 1" }, dot);
      el("animate", { attributeName: "opacity", values: "0;1;1;0", keyTimes: "0;.15;.8;1", dur, begin: `${at.toFixed(2)}s`, repeatCount: "indefinite" }, dot);
    }
    if (!reducedMotion()) { p.style.strokeDasharray = "1"; p.style.strokeDashoffset = "1"; p.classList.add("wk-draw"); p.style.transitionDelay = `${120 + i * 28}ms`; later(() => { p.style.strokeDashoffset = "0"; }); }
    return p;
  }
  function enter(g, dx, dy, i) {
    if (reducedMotion()) return;
    g.classList.add("wk-in");
    g.style.opacity = "0"; g.style.transform = `translate(${dx}px, ${dy}px)`; g.style.transitionDelay = `${60 + i * 30}ms`;
    later(() => { g.style.opacity = ""; g.style.transform = ""; });
  }
  const later = (fn) => requestAnimationFrame(() => requestAnimationFrame(fn));

  function page(list, s, max) {
    if (list.length <= max) return { shown: list, rest: 0 };
    const per = max - 1, pagesN = Math.ceil(list.length / per), p = pages[s] % pagesN;
    const shown = list.slice(p * per, p * per + per);
    return { shown, rest: list.length - shown.length };
  }

  function draw(from) {
    const W = width(), narrow = W < 620;
    const [Lall, Rall] = sides(focus);
    const MAX = narrow ? 6 : 8;
    const L = page(Lall, 0, MAX), R = page(Rall, 1, MAX);
    const nL = L.shown.length + (L.rest ? 1 : 0), nR = R.shown.length + (R.rest ? 1 : 0);
    const prIn = (x) => focus.in.get(x), prOut = (x) => focus.out.get(x);
    centres = new Map();
    let s = fig.querySelector("svg");
    const old = scene;
    if (old) { old.classList.add("out"); setTimeout(() => old.remove(), 260); }
    let H, f;
    if (!narrow) {
      const rowH = 36, cardH = 28, top = 30;
      H = top + MAX * rowH + 10;
      const colW = Math.round(Math.max(150, Math.min(260, W * 0.27))), fW = Math.round(Math.max(220, Math.min(340, W * 0.36))), fH = 112;
      f = { x: (W - fW) / 2, y: top + (MAX * rowH - fH) / 2, w: fW, h: fH };
      if (!s) s = svg(W, H, "", fig);
      s.setAttribute("viewBox", `0 0 ${W} ${H}`);
      scene = el("g", { class: "wk-scene" }, s);
      el("text", { class: "wk-h", x: 0, y: 14, text: calls ? `called by ${fmt(Lall.length)}` : `${fmt(Lall.length)} lead here` }, scene);
      el("text", { class: "wk-h", x: W, y: 14, "text-anchor": "end", text: calls ? `calls ${fmt(Rall.length)}` : `leads to ${fmt(Rall.length)}` }, scene);
      const links = el("g", {}, scene);
      const y0L = top + ((MAX - nL) * rowH) / 2, y0R = top + ((MAX - nR) * rowH) / 2;
      const anchor = (k, n) => f.y + 24 + (n > 1 ? (k * (f.h - 48)) / (n - 1) : (f.h - 48) / 2);
      L.shown.forEach((n, i) => {
        const y = y0L + i * rowH;
        item(scene, n, 0, y, colW, cardH, "L", i, prIn(n));
        const ax = f.x, ay = anchor(i, L.shown.length), mx = (colW + ax) / 2;
        link(links, `M${colW},${y + cardH / 2} C${mx},${y + cardH / 2} ${mx},${ay} ${ax},${ay}`, n, i);
      });
      if (L.rest) more(scene, L.rest, 0, y0L + L.shown.length * rowH, colW, cardH, 0, L.shown.length);
      R.shown.forEach((n, i) => {
        const y = y0R + i * rowH, x = W - colW;
        item(scene, n, x, y, colW, cardH, "R", i, prOut(n));
        const ax = f.x + f.w, ay = anchor(i, R.shown.length), mx = (ax + x) / 2;
        link(links, `M${ax},${ay} C${mx},${ay} ${mx},${y + cardH / 2} ${x},${y + cardH / 2}`, focus === n ? focus : n, i);
      });
      if (R.rest) more(scene, R.rest, W - colW, y0R + R.shown.length * rowH, colW, cardH, 1, R.shown.length);
      if (!Lall.length) el("text", { class: "wk-none", x: colW / 2, y: top + (MAX * rowH) / 2, "text-anchor": "middle", text: calls ? "no caller in this answer" : "nothing leads here" }, scene);
      if (!Rall.length) el("text", { class: "wk-none", x: W - colW / 2, y: top + (MAX * rowH) / 2, "text-anchor": "middle", text: calls ? "calls nothing in this answer" : "leads nowhere" }, scene);
    } else {
      // on a phone: what leads here above, the thing itself across the middle, what it leads to below
      const cw = (W - 8) / 2, ch = 28, gapY = 36, rows = MAX / 2;
      const yL = 22, fy = yL + rows * gapY + 22, fH = 100, yR = fy + fH + 44;
      H = yR + rows * gapY + 2;
      f = { x: 0, y: fy, w: W, h: fH };
      if (!s) s = svg(W, H, "", fig);
      s.setAttribute("viewBox", `0 0 ${W} ${H}`);
      scene = el("g", { class: "wk-scene" }, s);
      el("text", { class: "wk-h", x: 0, y: 12, text: calls ? `called by ${fmt(Lall.length)}` : `${fmt(Lall.length)} lead here` }, scene);
      el("text", { class: "wk-h", x: 0, y: yR - 12, text: calls ? `calls ${fmt(Rall.length)}` : `leads to ${fmt(Rall.length)}` }, scene);
      const links = el("g", {}, scene);
      const pos = (k, y0) => ({ x: (k % 2) * (cw + 8), y: y0 + Math.floor(k / 2) * gapY });
      const ax = (k, n) => f.x + 30 + (n > 1 ? (k * (f.w - 60)) / (n - 1) : (f.w - 60) / 2);
      L.shown.forEach((n, i) => {
        const p = pos(i, yL);
        item(scene, n, p.x, p.y, cw, ch, "T", i, prIn(n));
        const bx = p.x + cw / 2, by = p.y + ch, tx = ax(i, L.shown.length);
        link(links, `M${bx},${by} C${bx},${(by + fy) / 2} ${tx},${(by + fy) / 2} ${tx},${fy}`, n, i);
      });
      if (L.rest) { const p = pos(L.shown.length, yL); more(scene, L.rest, p.x, p.y, cw, ch, 0, L.shown.length); }
      R.shown.forEach((n, i) => {
        const p = pos(i, yR);
        item(scene, n, p.x, p.y, cw, ch, "B", i, prOut(n));
        const bx = p.x + cw / 2, tx = ax(i, R.shown.length), sy = fy + fH;
        link(links, `M${tx},${sy} C${tx},${(sy + p.y) / 2} ${bx},${(sy + p.y) / 2} ${bx},${p.y}`, n, i);
      });
      if (R.rest) { const p = pos(R.shown.length, yR); more(scene, R.rest, p.x, p.y, cw, ch, 1, R.shown.length); }
    }
    s.setAttribute("aria-label", `${focus.name}: ${Lall.length} lead here, it leads to ${Rall.length}`);
    // the thing itself, flying in from where it was picked
    const c = el("g", { class: `wk-focus cg${focus.g}`, tabindex: focus.href ? 0 : -1 }, scene);
    el("rect", { class: "bg", x: f.x, y: f.y, width: f.w, height: f.h, rx: 12 }, c);
    el("rect", { class: "top", x: f.x + 14, y: f.y - 1.5, width: f.w - 28, height: 4, rx: 2 }, c);
    // its shape, turning from the last one's into its own, and turning slowly while it is the one in the middle
    const sx = f.x + 42, sy = f.y + f.h / 2 + 2, to = shapeOf(focus), from0 = lastShape || to;
    const spin = el("g", { class: "wk-spin" }, c);
    const aura = el("path", { class: "aura", d: pathOf(from0, to, 0, sx, sy, 31) }, spin);
    const big = el("path", { class: "sh big", d: pathOf(from0, to, 0, sx, sy, 22) }, spin);
    if (from0 !== to && !reducedMotion()) {
      const t0 = performance.now();
      const morph = (now) => { const m = Math.min(1, (now - t0) / 700), e = ease(m); big.setAttribute("d", pathOf(from0, to, e, sx, sy, 22)); aura.setAttribute("d", pathOf(from0, to, e, sx, sy, 31)); if (m < 1) requestAnimationFrame(morph); };
      requestAnimationFrame(morph);
    } else { big.setAttribute("d", pathOf(to, to, 0, sx, sy, 22)); aura.setAttribute("d", pathOf(to, to, 0, sx, sy, 31)); }
    lastShape = to;
    // the name at the size that fits it, down to 13px, and cut only past that
    const tx = f.x + 84, room = f.w - 100, size = Math.max(13, Math.min(18, room / (focus.name.length * 0.56)));
    const nm = el("text", { class: "nm", x: tx, y: f.y + 36, text: fit(focus.name, Math.floor(room / (size * 0.56))) }, c);
    nm.style.fontSize = `${size.toFixed(1)}px`;
    el("text", { class: "wh", x: tx, y: f.y + 58, text: fit(where(focus), Math.floor((f.w - 100) / 7.4)) }, c);
    el("text", { class: "ct", x: tx, y: f.y + 84, text: calls ? `← ${fmt(Lall.length)} · ${fmt(Rall.length)} →${focus.self ? " · calls itself" : ""}` : `← ${fmt(Lall.length)} in · ${fmt(Rall.length)} out →` }, c);
    if (focus.href) { el("text", { class: "lk", x: f.x + f.w - 16, y: f.y + 84, "text-anchor": "end", text: "open its entry ↗" }, c); c.addEventListener("click", () => { location.href = focus.href; }); }
    c.addEventListener("pointermove", (e) => tip(ptip(focus), e.clientX, e.clientY));
    c.addEventListener("pointerleave", () => tip(null));
    if (from && !reducedMotion()) {
      c.classList.add("wk-fly");
      c.style.transform = `translate(${from.x - (f.x + f.w / 2)}px, ${from.y - (f.y + f.h / 2)}px) scale(.55)`;
      later(() => { c.style.transform = ""; });
    }
    say();
  }

  function walk(n, from) {
    if (!n) return;
    focus = n; pages = [0, 0];
    if (trail[trail.length - 1] !== n) trail.push(n);
    if (trail.length > 40) trail = trail.slice(-40);
    trailSay();
    if (view === "walk") draw(from);
  }

  // ---- between folders ----
  function flow() {
    const W = width(), narrow = W < 620;
    fig.textContent = ""; scene = null;
    const labW = Math.round(narrow ? W * 0.31 : Math.min(230, W * 0.25)), bw = 10;
    const xL = labW, xR = W - labW - bw;
    const outS = new Map(), inS = new Map();
    for (const [k, c] of M) { const [a, b] = k.split(">").map(Number); outS.set(a, (outS.get(a) || 0) + c); inS.set(b, (inS.get(b) || 0) + c); }
    const order = G.map((g) => g.i);
    const total = [...M.values()].reduce((a, b) => a + b, 0) || 1;
    const gap = 10, H0 = Math.max(260, G.length * 46 + 40);
    const scale = (H0 - 40 - gap * (G.length - 1)) / total;
    const s = svg(W, H0, "The edges, added up by where their two ends live", fig);
    const root = el("g", { class: "wk-flow" }, s);
    const bands = el("g", {}, root);
    const yL = new Map(), yR = new Map();
    let y = 20;
    for (const g of order) { yL.set(g, y); y += Math.max(2, (outS.get(g) || 0) * scale) + gap; }
    const bottom = y;
    y = 20;
    for (const g of order) { yR.set(g, y); y += Math.max(2, (inS.get(g) || 0) * scale) + gap; }
    const H = Math.max(bottom, y) + 10;
    s.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const curL = new Map(yL), curR = new Map(yR);
    let i = 0;
    const all = [];
    for (const a of order) for (const b of order) {
      const c = M.get(`${a}>${b}`);
      if (!c) continue;
      const h = Math.max(0.8, c * scale), l0 = curL.get(a), r0 = curR.get(b);
      curL.set(a, l0 + h); curR.set(b, r0 + h);
      const mx = (xL + bw + xR) / 2;
      const p = el("path", { class: `wk-band cg${a}`, d: `M${xL + bw},${l0} C${mx},${l0} ${mx},${r0} ${xR},${r0} L${xR},${r0 + h} C${mx},${r0 + h} ${mx},${l0 + h} ${xL + bw},${l0 + h} Z`, tabindex: 0 }, bands);
      p.dataset.a = a; p.dataset.b = b;
      all.push(p);
      const pairs = () => { const out = []; for (const x of N) if (x.g === a) for (const y2 of x.out.keys()) if (y2.g === b) out.push([x, y2]); return out; };
      p.addEventListener("pointermove", (e) => {
        const ps = pairs();
        tip(`<b>${fmt(c)}</b> edge${c === 1 ? "" : "s"} from <b>${esc(G.find((g) => g.i === a).name)}</b> to <b>${esc(G.find((g) => g.i === b).name)}</b><br>${ps.slice(0, 5).map(([x, y2]) => `${esc(x.name)} → ${esc(y2.name)}`).join("<br>")}${ps.length > 5 ? `<br><small>and ${fmt(ps.length - 5)} more</small>` : ""}`, e.clientX, e.clientY);
        root.classList.add("hl"); p.classList.add("on");
      });
      p.addEventListener("pointerleave", () => { tip(null); root.classList.remove("hl"); p.classList.remove("on"); });
      p.addEventListener("click", () => {
        // walk from the busiest function on this band's left end
        const ps = pairs(), score = new Map();
        for (const [x] of ps) score.set(x, (score.get(x) || 0) + 1);
        const best = [...score].sort((u, v) => v[1] - u[1] || v[0].deg - u[0].deg)[0];
        take(); setView("walk"); walk(best ? best[0] : focus, null);
      });
      if (!reducedMotion()) { p.style.opacity = "0"; p.style.transitionDelay = `${i * 40}ms`; later(() => { p.style.opacity = ""; }); }
      i++;
    }
    const sideLabel = (g, x, y0, h, anchor, n) => {
      const grp = G.find((q) => q.i === g);
      const t = el("text", { class: `wk-lab`, x, y: y0 + Math.max(h, 2) / 2 + 4, "text-anchor": anchor }, root);
      el("tspan", { text: fit(grp.name, Math.floor((labW - 16) / 7.2) - String(n).length - 1) }, t);
      el("tspan", { class: "c", dx: 5, text: fmt(n) }, t);
      const hover = (on) => { root.classList.toggle("hl", on); for (const p of all) p.classList.toggle("on", on && (+p.dataset.a === g || +p.dataset.b === g)); };
      t.addEventListener("pointerenter", () => hover(true)); t.addEventListener("pointerleave", () => hover(false));
    };
    for (const g of order) {
      const hl = Math.max(2, (outS.get(g) || 0) * scale), hr = Math.max(2, (inS.get(g) || 0) * scale);
      el("rect", { class: `wk-gbar cg${g}`, x: xL, y: yL.get(g), width: bw, height: hl, rx: 2 }, root);
      el("rect", { class: `wk-gbar cg${g}`, x: xR, y: yR.get(g), width: bw, height: hr, rx: 2 }, root);
      sideLabel(g, xL - 8, yL.get(g), hl, "end", outS.get(g) || 0);
      sideLabel(g, xR + bw + 8, yR.get(g), hr, "start", inS.get(g) || 0);
    }
    el("text", { class: "wk-h", x: xL + bw, y: 12, text: calls ? "callers" : "from" }, root);
    el("text", { class: "wk-h", x: xR, y: 12, "text-anchor": "end", text: calls ? "called" : "to" }, root);
    say();
  }

  function setView(v) {
    view = v;
    box.querySelectorAll(".wk-tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.v === v)));
    play.hidden = find.parentElement.hidden = v !== "walk";
    if (v === "flow") { pause(); flow(); } else { fig.textContent = ""; scene = null; draw(null); }
  }

  // ---- by itself: along an edge to the busiest neighbour not seen lately, else to the next of the busiest ----
  function next() {
    const recent = new Set(trail.slice(-10));
    const [L, R] = sides(focus);
    const near = [...R, ...L].filter((n) => n.deg >= 2 && !recent.has(n)).sort((a, b) => b.deg - a.deg)[0];
    const n = near || hubs.find((h) => !recent.has(h)) || hubs[(hubs.indexOf(focus) + 1) % hubs.length];
    walk(n, centres.get(n) || null);
  }
  function tick() {
    if (!box.isConnected) { pause(); return; }
    if (!playing) return;
    next();
    timer = setTimeout(tick, 3800);
  }
  function start() { if (playing || view !== "walk" || !seen || reducedMotion()) return; playing = true; play.textContent = "Pause"; play.setAttribute("aria-pressed", "false"); timer = setTimeout(tick, 3200); say(); }
  function pause() { playing = false; clearTimeout(timer); play.textContent = "Play"; play.setAttribute("aria-pressed", "true"); if (focus && view === "walk") say(); }
  function take() { userTook = true; pause(); }
  play.addEventListener("click", () => { if (playing) take(); else { userTook = false; seen = true; playing = false; start(); if (reducedMotion()) { playing = true; play.textContent = "Pause"; tick(); } } });
  box.querySelectorAll(".wk-tabs button").forEach((b) => b.addEventListener("click", () => { take(); setView(b.dataset.v); }));
  find.addEventListener("change", () => { const n = byName.get(find.value.trim()); if (n) { take(); walk(n, null); find.value = ""; } });
  trailEl.addEventListener("click", (e) => { const b = e.target.closest("button[data-k]"); if (!b) return; take(); const n = trail[+b.dataset.k]; trail = trail.slice(0, +b.dataset.k + 1); focus = n; pages = [0, 0]; trailSay(); draw(null); });
  box.querySelector(".wk-legend").addEventListener("pointerover", (e) => { const sp = e.target.closest("[data-g]"); box.classList.toggle("wk-pick", !!sp); box.dataset.pick = sp ? sp.dataset.g : ""; for (const it of box.querySelectorAll(".wk-item, .wk-link, .wk-band")) it.classList.toggle("wk-dim", !!sp && !it.classList.contains(`cg${sp.dataset.g}`)); });
  box.querySelector(".wk-legend").addEventListener("pointerleave", () => { for (const it of box.querySelectorAll(".wk-dim")) it.classList.remove("wk-dim"); });

  focus = hubs[0];
  trail = [focus];
  draw(null);
  new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    const s = fig.querySelector("svg");
    if (s && s.pauseAnimations) { if (seen) s.unpauseAnimations(); else s.pauseAnimations(); }
    if (seen && !userTook) start(); else if (!seen && playing) { playing = false; clearTimeout(timer); }
  }, { threshold: 0.3 }).observe(box);
  let lastW = width();
  new ResizeObserver(() => { const w = width(); if (Math.abs(w - lastW) < 8) return; lastW = w; if (view === "walk") { fig.textContent = ""; scene = null; draw(null); } else flow(); }).observe(fig);
  if (reducedMotion()) pause();
  return "graph";
}
