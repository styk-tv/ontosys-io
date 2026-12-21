// An answer from ontosys, drawn by its shape rather than by the question that asked it, so a question you write
// yourself is drawn too. views(answer) lists the drawings that fit, the best first; each draws into a box and returns
// a sentence that says how to read it. What fits nothing is left to the table.
//   ladder    a growth class (or two: on every path, at worst) for each thing, or a count of each class
//   timeline  rows with a date
//   rings     cycles written "a → b → c"
//   relations rows that pair things in the code, or a graph (./walk.js: one at a time, and bands between folders)
//   pair      a name and two numbers, either side of it
//   columns   a name and three numbers or more, each column to its own scale
//   bars      a name and a number
//   chain     pairs of names that join up, drawn from where they start to where they end
//   sheet     a property and its values
//   cards     rows grouped by a column whose values repeat
//   list      one column
import "./drawn.css";
import { el, svg, clear, fit, tip, esc, fmt, GROWTH, GLABEL } from "../site/svg.js";
import { shorten, termHref } from "./client.js";
import { reducedMotion } from "../site/scene.js";
import { SHAPE, pathOf } from "../site/shapes.js";
import { relations, about, shapeOf } from "../query/walk.js";

const GRE = /^https:\/\/ontosys\.io\/ns\/code#(O1|OLogN|ON|ONLogN|ON2|ON3|ONK|OExp)$/;
const ORDER = GROWTH.map(([k]) => k);
const NUM = /#(integer|decimal|double|float|long|int|short|byte|nonNegativeInteger|positiveInteger|unsignedInt|unsignedLong)$/;
const TERM = /^(code|cx|co|ex|rdfs|rdf|xsd):/;
const growthOf = (t) => (t?.type === "iri" ? (GRE.exec(t.value) || [])[1] || null : null);
const isNum = (t) => t?.type === "literal" && NUM.test(t.datatype || "");
const isDate = (t) => t?.type === "literal" && /#(dateTime|date)$/.test(t.datatype || "");
const isTerm = (t) => t?.type === "iri" && TERM.test(shorten(t.value));
const isEntity = (t) => t?.type === "iri" && !isTerm(t) && !growthOf(t);
const nsOf = (t) => { const m = TERM.exec(shorten(t.value)); return !m ? "x" : m[1] === "cx" ? "code" : /^(rdf|rdfs|xsd)$/.test(m[1]) ? "w3" : m[1]; };
let uid = 0;

// a term as a person reads it
export function text(t) {
  if (!t) return "";
  if (t.type === "iri") { const g = growthOf(t); return g ? GLABEL[g] : isTerm(t) ? shorten(t.value) : t.label || about(t).name; }
  if (t.type === "bnode") return `_:${t.value}`;
  return t.value;
}
const num = (t) => Number(t?.value || 0);
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
// a count column whose name says nothing more than "how many": n, count, total
const COUNTISH = /^(n|c|cnt|count|num|number|total|howmany)$/i;
const measure = (v, lab) => (COUNTISH.test(v) ? `How many of each <b>${esc(lab)}</b>` : `<b>${esc(cap(v))}</b> for each ${esc(lab)}`);
const when = (t) => { const d = new Date(t.value); return isNaN(d) ? t.value : d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC"; };

// the shape of a thing: what the code holds by its kind (a function a hexagon, …), a vocabulary term a dot
// a name with no IRI is known by its column: ?function, ?caller, ?file, ?type
const HINT = [[/func|^fn|call|next|method|target|reach/i, "fn"], [/file|path/i, "file"], [/type|struct|class|record/i, "struct"], [/field|member/i, "field"]];
function kindOf(t, hint) {
  if (!t) return { shape: SHAPE.circle, cls: "k-val" };
  if (isTerm(t)) return { shape: SHAPE.circle, cls: `ns-${nsOf(t)}` };
  if (t.type === "iri") { const a = about(t); return { shape: shapeOf(a), cls: a.kind === "xsym" ? "k-out" : a.kind === "file" ? "k-file" : "k-code" }; }
  const w = String(t.value).toLowerCase();
  const map = { field: "field", method: "method", function: "fn", fn: "fn", file: "file", struct: "struct", class: "class", type: "type" };
  if (map[w]) return { shape: shapeOf({ kind: map[w] }), cls: "k-code" };
  const h = hint && HINT.find(([re]) => re.test(hint));
  if (h) return { shape: shapeOf({ kind: h[1] }), cls: h[1] === "file" ? "k-file" : "k-code" };
  return { shape: SHAPE.circle, cls: "k-val" };
}
const glyphHtml = (t, r = 7, hint) => { const k = kindOf(t, hint); return `<svg class="dw-gl ${k.cls}" viewBox="-10 -10 20 20" aria-hidden="true"><path d="${pathOf(k.shape, k.shape, 0, 0, 0, r)}"/></svg>`; };
function glyph(t, x, y, r, parent, extra = "", hint) {
  const k = kindOf(t, hint);
  return el("path", { d: pathOf(k.shape, k.shape, 0, x, y, r), class: `dw-sh ${k.cls} ${extra}` }, parent);
}
// a name, linked to its entry when it is a term of the vocabulary
function label(t, x, y, max, parent, cls = "dw-t") {
  const s = fit(text(t), max);
  const href = t?.type === "iri" ? termHref(t.value) : null;
  const host = href ? el("a", { href }, parent) : parent;
  const e = el("text", { x, y, class: cls, text: s }, host);
  if (t?.type === "iri" && !growthOf(t)) e.appendChild(el("title", { text: t.value }));
  else if (s !== text(t)) e.appendChild(el("title", { text: text(t) }));
  return e;
}
const width = (host) => Math.max(300, Math.min(1000, Math.round(host.clientWidth || 800)));
const later = (fn, ms) => (reducedMotion() ? fn() : setTimeout(fn, ms));
const hover = (node, html) => {
  node.addEventListener("pointermove", (e) => tip(html(), e.clientX, e.clientY));
  node.addEventListener("pointerleave", () => tip(null));
};

// what each column of an answer holds
function profile(a) {
  const P = {};
  for (const v of a.vars) {
    const vals = a.rows.map((r) => r[v]).filter(Boolean);
    const n = vals.length;
    P[v] = {
      n,
      num: n > 0 && vals.every(isNum) && !/line|column|offset|^id$|index|position/i.test(v),
      growth: n > 0 && vals.every((t) => growthOf(t)),
      date: n > 0 && vals.every(isDate),
      entity: n > 0 && vals.filter(isEntity).length >= n * 0.8,
      term: n > 0 && vals.every(isTerm),
      arrow: n > 0 && vals.filter((t) => t.type === "literal" && t.value.includes(" → ")).length >= n * 0.6,
      distinct: new Set(vals.map((t) => t.value)).size,
      len: n ? vals.reduce((s, t) => s + text(t).length, 0) / n : 0,
    };
  }
  return P;
}
const named = (a, P) => a.vars.filter((v) => P[v].n && !P[v].num && !P[v].growth && !P[v].date);

const DRAWINGS = [
  { id: "ladder", label: "Ladder", fits: (a, P) => a.vars.some((v) => P[v].growth) && a.rows.length <= 120, draw: ladder },
  { id: "timeline", label: "Timeline", fits: (a, P) => a.vars.some((v) => P[v].date) && a.rows.length <= 400, draw: timeline },
  { id: "rings", label: "Rings", fits: (a, P) => a.vars.some((v) => P[v].arrow) && a.rows.length <= 60, draw: rings },
  { id: "relations", label: "Relations", fits: (a, P) => a.kind === "graph" || a.vars.filter((v) => P[v].entity).length >= 2, draw: walk },
  { id: "pair", label: "Pair", fits: (a, P) => a.vars.filter((v) => P[v].num).length === 2 && a.vars.some((v) => P[v].n && !P[v].num) && a.rows.length <= 80, draw: pair },
  { id: "columns", label: "Columns", fits: (a, P) => a.vars.filter((v) => P[v].num).length >= 3 && a.vars.some((v) => P[v].n && !P[v].num) && a.rows.length <= 80, draw: columns },
  { id: "bars", label: "Bars", fits: (a, P) => a.vars.filter((v) => P[v].num).length === 1 && a.vars.some((v) => P[v].n && !P[v].num) && a.rows.length <= 120, draw: bars },
  { id: "chain", label: "Chain", fits: chainFits, draw: chain },
  { id: "sheet", label: "Sheet", fits: (a, P) => a.vars.length === 2 && a.rows.length <= 80 && a.rows.every((r) => r[a.vars[0]]?.type === "iri") && !P[a.vars[1]].num, draw: sheet },
  { id: "cards", label: "Cards", fits: (a, P) => a.kind !== "graph" && !!groupVar(a, P) && a.rows.length <= 600, draw: cards },
  { id: "list", label: "List", fits: (a, P) => a.vars.length === 1 && a.rows.length <= 400, draw: list },
];

// the drawings that fit this answer, the best first: [{ id, label }]
export function views(answer) {
  if (answer.kind === "ask") return [{ id: "yes", label: "Answer" }];
  if (!answer.rows?.length) return [];
  const P = profile(answer);
  return DRAWINGS.filter((d) => { try { return d.fits(answer, P); } catch { return false; } }).slice(0, 3).map(({ id, label }) => ({ id, label }));
}

// draw it into host: returns the sentence that says how to read it
export function drawView(host, answer, id) {
  clear(host);
  const box = document.createElement("div");
  box.className = `dw dwv-${id}`;
  host.appendChild(box);
  const said = answer.kind === "ask" ? yes(box, answer) : DRAWINGS.find((x) => x.id === id).draw(box, answer, profile(answer));
  if (said) { const p = document.createElement("p"); p.className = "dw-cap"; p.innerHTML = said; host.appendChild(p); }
  return said;
}

// ---- yes or no ---------------------------------------------------------------------------------------------------
function yes(box, a) {
  const s = svg(260, 120, a.boolean ? "yes" : "no", box);
  s.classList.add("dw-yes");
  el("path", { d: pathOf(SHAPE.hexagon, SHAPE.hexagon, 0, 60, 60, 40), class: `dw-yn ${a.boolean ? "y" : "n"}` }, s);
  el("path", { d: a.boolean ? "M42,61 L55,74 L79,47" : "M46,46 L74,74 M74,46 L46,74", class: "dw-ynm" }, s);
  el("text", { x: 120, y: 70, class: "dw-ynt", text: a.boolean ? "Yes" : "No" }, s);
  return `The pattern ${a.boolean ? "is" : "is not"} in the build.`;
}

// ---- the growth ladder -------------------------------------------------------------------------------------------
function ladder(box, a, P) {
  const gv = a.vars.filter((v) => P[v].growth);
  const lo = gv.find((v) => /low|min|every|best/i.test(v)) || gv[0];
  const hi = gv.length > 1 ? gv.find((v) => v !== lo && /up|max|worst/i.test(v)) || gv.find((v) => v !== lo) : null;
  const lab = named(a, P)[0];
  const count = a.vars.find((v) => P[v].num);
  if (!lab && count) return histogram(box, a, gv[0], count);
  const note = named(a, P).filter((v) => v !== lab).sort((x, y) => P[y].len - P[x].len)[0];
  const rows = a.rows.slice(0, 60);
  const W = width(box);
  const idx = (t) => ORDER.indexOf(growthOf(t));
  const used = rows.flatMap((r) => [idx(r[lo]), hi ? idx(r[hi]) : -1]).filter((i) => i >= 0);
  const last = Math.min(ORDER.length - 1, Math.max(3, Math.max(...used) + 1));
  const L = Math.min(250, Math.round(W * 0.34)), right = 18;
  const colW = (W - L - right) / (last + 1);
  const tight = colW < 88, top = tight ? 52 : 40;
  const cx = (i) => L + colW * (i + 0.5);
  const rowH = note ? 46 : 34;
  const narrow = W < 440;
  const H = top + rows.length * rowH + (hi ? (narrow ? 46 : 30) : 10);
  const s = svg(W, H, `${hi ? `${lo} to ${hi}` : lo}, for each ${lab}`, box);
  const defs = el("defs", {}, s);
  for (let i = 0; i <= last; i++) {
    const g = ORDER[i];
    el("text", { x: cx(i), y: tight && i % 2 ? 30 : 14, class: `dw-gh gf-${g}${colW < 46 ? " sm" : ""}`, "text-anchor": "middle", text: GLABEL[g] }, s);
    el("line", { x1: cx(i), y1: tight && i % 2 ? 36 : tight ? 20 : 26, x2: cx(i), y2: top + rows.length * rowH, class: "dw-grid" }, s);
  }
  const chars = Math.max(10, Math.floor((L - 34) / 7.2));
  rows.forEach((r, i) => {
    const y = top + i * rowH + 12;
    const g = el("g", { class: "dw-row" }, s);
    glyph(r[lab], 14, y, 7, g, "", lab);
    label(r[lab], 28, y + 4.5, chars, g);
    if (note && r[note]) el("text", { x: 28, y: y + 21, class: "dw-note", text: fit(text(r[note]), Math.floor((W - 40) / 6.3)) }, g);
    const l = idx(r[lo]), h = hi ? idx(r[hi]) : l;
    if (l < 0 && h < 0) return;
    const a0 = cx(l < 0 ? h : l), a1 = cx(h < 0 ? l : h);
    if (h > l && l >= 0) {
      const id = `dwg${++uid}`;
      const lg = el("linearGradient", { id, gradientUnits: "userSpaceOnUse", x1: a0, y1: 0, x2: a1, y2: 0 }, defs);
      el("stop", { offset: 0, class: `dw-stop-${ORDER[l]}` }, lg);
      el("stop", { offset: 1, class: `dw-stop-${ORDER[h]}` }, lg);
      const bar = el("line", { x1: a0, y1: y, x2: a1, y2: y, stroke: `url(#${id})`, class: "dw-range", pathLength: 1 }, g);
      later(() => bar.classList.add("on"), 120 + i * 40);
    }
    if (hi && l >= 0) el("circle", { cx: a0, cy: y, r: 5.5, class: `dw-lo gs-${ORDER[l]}` }, g);
    el("circle", { cx: a1, cy: y, r: 6.5, class: `dw-hi gf-${ORDER[h < 0 ? l : h]}` }, g);
    hover(g, () => `<b>${esc(text(r[lab]))}</b><br>${hi ? `on every path ${esc(text(r[lo]))} · at worst ${esc(text(r[hi]))}` : esc(text(r[lo]))}${note && r[note] ? `<br><small>${esc(text(r[note]))}</small>` : ""}`);
  });
  if (hi) {
    const k = el("g", { class: "dw-key" }, s);
    const kx = narrow ? 14 : L, y1 = narrow ? H - 25 : H - 9, x2 = narrow ? kx : kx + 170, y2 = H - 9;
    el("circle", { cx: kx + 6, cy: y1, r: 5, class: "dw-lo gs-ON" }, k);
    el("text", { x: kx + 16, y: y1 + 4, class: "dw-note", text: `${lo}: on every path` }, k);
    el("circle", { cx: x2 + 6, cy: y2, r: 5.5, class: "dw-hi gf-ON2" }, k);
    el("text", { x: x2 + 16, y: y2 + 4, class: "dw-note", text: `${hi}: at worst` }, k);
  }
  return `${a.rows.length > rows.length ? `The first ${rows.length} of ${fmt(a.rows.length)} rows. ` : ""}Each ${esc(lab)} on the ladder of growth classes${hi ? `, from <b>${esc(lo)}</b> (hollow, the class on every path) to <b>${esc(hi)}</b> (filled, at worst)` : ""}${note ? `, with its <b>${esc(note)}</b> below` : ""}.`;
}

function histogram(box, a, gv, count) {
  const W = width(box), H = 262, base = 200, top = 30;
  const s = svg(W, H, `${count} for each ${gv}`, box);
  const by = new Map(a.rows.map((r) => [growthOf(r[gv]), num(r[count])]));
  const max = Math.max(...by.values(), 1);
  const colW = (W - 20) / ORDER.length, bw = Math.min(54, colW * 0.62), tight = colW < 84;
  el("line", { x1: 10, y1: base, x2: W - 10, y2: base, class: "dw-axis" }, s);
  ORDER.forEach((g, i) => {
    const x = 10 + colW * (i + 0.5), v = by.get(g) || 0, h = v ? Math.max(3, ((base - top) * v) / max) : 0;
    const col = el("g", { class: "dw-col" }, s);
    if (v) {
      const r = el("rect", { x: x - bw / 2, y: base - h, width: bw, height: h, rx: 5, class: `dw-hbar gf-${g}` }, col);
      later(() => r.classList.add("on"), 80 + i * 60);
      el("text", { x, y: base - h - 8, class: "dw-v", "text-anchor": "middle", text: fmt(v) }, col);
    } else el("rect", { x: x - bw / 2, y: base - 2, width: bw, height: 2, rx: 1, class: "dw-stub" }, col);
    el("text", { x, y: base + (tight && i % 2 ? 38 : 20), class: `dw-gh gf-${g}`, "text-anchor": "middle", text: GLABEL[g] }, col);
    hover(col, () => `<b>${GLABEL[g]}</b><br>${esc(count)}: ${fmt(v)}`);
  });
  return `${COUNTISH.test(count) ? "How many" : `<b>${esc(cap(count))}</b>`} in each growth class, the cheapest on the left. A class with none is a stub on the line.`;
}

// ---- bars, a pair, columns ---------------------------------------------------------------------------------------
function rowName(t, g, x, y, chars, hint) {
  glyph(t, x + 7, y, 6.5, g, "", hint);
  return label(t, x + 20, y + 4.5, chars, g);
}
function bars(box, a, P) {
  const v = a.vars.find((x) => P[x].num);
  const lab = a.vars.find((x) => x !== v && P[x].n && !P[x].num);
  const note = a.vars.find((x) => x !== v && x !== lab && P[x].n && !P[x].num);
  const rows = a.rows.slice(0, 60);
  const W = width(box), L = Math.min(280, Math.round(W * 0.38)), rowH = note ? 42 : 30, top = 8;
  const H = top + rows.length * rowH + 6;
  const s = svg(W, H, `${v} for each ${lab}`, box);
  const max = Math.max(...rows.map((r) => num(r[v])), 1);
  const span = W - L - 64;
  const chars = Math.max(10, Math.floor((L - 30) / 7.2));
  rows.forEach((r, i) => {
    const y = top + i * rowH + 13;
    const g = el("g", { class: "dw-row" }, s);
    rowName(r[lab], g, 4, y, chars, lab);
    el("rect", { x: L, y: y - 7, width: span, height: 14, rx: 7, class: "dw-track" }, g);
    const w = Math.max(4, (span * num(r[v])) / max);
    const gc = growthOf(r[lab]);
    const b = el("rect", { x: L, y: y - 7, width: w, height: 14, rx: 7, class: `dw-bar ${gc ? `gf-${gc}` : `ns-${r[lab]?.type === "iri" ? nsOf(r[lab]) : "x"}`}` }, g);
    later(() => b.classList.add("on"), 40 + i * 30);
    el("text", { x: L + w + 8, y: y + 4.5, class: "dw-v", text: fmt(num(r[v])) }, g);
    if (note && r[note]) el("text", { x: L, y: y + 22, class: "dw-note", text: fit(text(r[note]), Math.floor(span / 6.3)) }, g);
    hover(g, () => `<b>${esc(text(r[lab]))}</b><br>${esc(v)}: ${fmt(num(r[v]))}${note && r[note] ? `<br><small>${esc(fit(text(r[note]), 300))}</small>` : ""}`);
  });
  return `${a.rows.length > rows.length ? `The first ${rows.length} of ${fmt(a.rows.length)} rows. ` : ""}${measure(v, lab)}${note ? `, with its <b>${esc(note)}</b> under the bar` : ""}.`;
}

function pair(box, a, P) {
  const [v1, v2] = a.vars.filter((x) => P[x].num);
  const lab = a.vars.find((x) => P[x].n && !P[x].num);
  const rows = a.rows.slice(0, 60);
  const W = width(box), C = Math.min(250, Math.round(W * 0.34)), rowH = 30, top = 34;
  const H = top + rows.length * rowH + 8;
  const s = svg(W, H, `${v1} and ${v2} for each ${lab}`, box);
  const m1 = Math.max(...rows.map((r) => num(r[v1])), 1), m2 = Math.max(...rows.map((r) => num(r[v2])), 1);
  const shared = Math.max(m1, m2) / Math.min(m1, m2) <= 4;
  const M1 = shared ? Math.max(m1, m2) : m1, M2 = shared ? Math.max(m1, m2) : m2;
  const side = (W - C) / 2 - 40;
  const cl = (W - C) / 2, cr = cl + C;
  el("text", { x: cl - 6, y: 16, class: "dw-ph a", "text-anchor": "end", text: `← ${v1}` }, s);
  el("text", { x: cr + 6, y: 16, class: "dw-ph b", text: `${v2} →` }, s);
  const chars = Math.max(8, Math.floor((C - 30) / 7.2));
  rows.forEach((r, i) => {
    const y = top + i * rowH + 10;
    const g = el("g", { class: "dw-row" }, s);
    glyph(r[lab], cl + 12, y, 6.5, g, "", lab);
    label(r[lab], cl + 24, y + 4.5, chars, g);
    const w1 = Math.max(3, (side * num(r[v1])) / M1), w2 = Math.max(3, (side * num(r[v2])) / M2);
    const b1 = el("rect", { x: cl - 6 - w1, y: y - 7, width: w1, height: 14, rx: 7, class: "dw-bar dw-pa" }, g);
    const b2 = el("rect", { x: cr + 6, y: y - 7, width: w2, height: 14, rx: 7, class: "dw-bar dw-pb" }, g);
    el("text", { x: cl - 12 - w1, y: y + 4.5, class: "dw-v", "text-anchor": "end", text: fmt(num(r[v1])) }, g);
    el("text", { x: cr + 12 + w2, y: y + 4.5, class: "dw-v", text: fmt(num(r[v2])) }, g);
    later(() => { b1.classList.add("on"); b2.classList.add("on"); }, 40 + i * 30);
    hover(g, () => `<b>${esc(text(r[lab]))}</b><br>${esc(v1)}: ${fmt(num(r[v1]))} · ${esc(v2)}: ${fmt(num(r[v2]))}`);
  });
  return `${a.rows.length > rows.length ? `The first ${rows.length} of ${fmt(a.rows.length)} rows. ` : ""}<b>${esc(cap(v1))}</b> to the left and <b>${esc(v2)}</b> to the right of each ${esc(lab)}, ${shared ? "on one scale" : "each to its own scale"}.`;
}

function columns(box, a, P) {
  const vs = a.vars.filter((x) => P[x].num);
  const lab = a.vars.find((x) => P[x].n && !P[x].num);
  const rows = a.rows.slice(0, 60);
  const W = width(box), L = Math.min(250, Math.round(W * (W < 600 ? 0.4 : 0.32))), rowH = 28, top = 34;
  const H = top + rows.length * rowH + 8;
  const s = svg(W, H, `${vs.join(", ")} for each ${lab}`, box);
  const cw = (W - L) / vs.length;
  const chars = Math.max(8, Math.floor((L - 30) / 7.2));
  vs.forEach((v, k) => {
    el("text", { x: L + cw * k + 4, y: 16, class: `dw-ph c${k % 5}`, text: fit(v.replace(/_/g, " "), Math.floor(cw / 7)) }, s);
    el("line", { x1: L + cw * k, y1: 24, x2: L + cw * k, y2: H - 4, class: "dw-grid" }, s);
  });
  const max = vs.map((v) => Math.max(...rows.map((r) => num(r[v])), 1));
  rows.forEach((r, i) => {
    const y = top + i * rowH + 10;
    const g = el("g", { class: "dw-row" }, s);
    rowName(r[lab], g, 4, y, chars, lab);
    vs.forEach((v, k) => {
      const span = cw - 44, w = Math.max(3, (span * num(r[v])) / max[k]);
      const b = el("rect", { x: L + cw * k + 4, y: y - 6, width: w, height: 12, rx: 6, class: `dw-bar c${k % 5}` }, g);
      el("text", { x: L + cw * k + 10 + w, y: y + 4, class: "dw-v", text: fmt(num(r[v])) }, g);
      later(() => b.classList.add("on"), 40 + i * 25 + k * 60);
    });
    hover(g, () => `<b>${esc(text(r[lab]))}</b><br>${vs.map((v) => `${esc(v)}: ${fmt(num(r[v]))}`).join(" · ")}`);
  });
  return `${a.rows.length > rows.length ? `The first ${rows.length} of ${fmt(a.rows.length)} rows. ` : ""}${vs.map((v, i) => `<b>${esc(i ? v : cap(v))}</b>`).join(", ")} for each ${esc(lab)}, each column to its own scale: the longest bar in a column is its largest value.`;
}

// ---- rings: cycles of calls --------------------------------------------------------------------------------------
// a small cycle names its functions above and below each; a large one takes a whole row and names them to the side
function rings(box, a, P) {
  const v = a.vars.find((x) => P[x].arrow);
  // the small rings first, two or three to a row, then the large, a row each
  const rows = a.rows.slice(0, 24).map((r, i) => ({ r, i, n: text(r[v]).split(/\s*→\s*/).length })).sort((x, y) => (x.n > 5) - (y.n > 5) || x.i - y.i).map((x) => x.r);
  const W = width(box);
  const cells = [];
  let x = 0, y = 0, rowH = 0;
  for (const r of rows) {
    const names = text(r[v]).split(/\s*→\s*/).filter(Boolean);
    const big = names.length > 5;
    const w = Math.min(W, big ? 620 : 300), h = big ? 290 : 236;
    if (x + w > W + 1) { x = 0; y += rowH; rowH = 0; }
    cells.push({ r, names, big, x, y, w, h });
    x += w; rowH = Math.max(rowH, h);
  }
  const H = y + rowH + 6;
  const s = svg(W, H, `${rows.length} cycles`, box);
  const mk = `dwa${++uid}`;
  const m = el("marker", { id: mk, viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto" }, el("defs", {}, s));
  el("path", { d: "M0,0 L10,5 L0,10 z", class: "dw-arrowhead" }, m);
  cells.forEach(({ names, big, x: x0, y: y0, w, h }, k) => {
    const n = names.length;
    const cx = x0 + w / 2, cy = y0 + h / 2 - 8;
    const R = big ? Math.min(104, w / 2 - 120) : n <= 2 ? 52 : n <= 4 ? 62 : 72;
    const g = el("g", { class: "dw-ring" }, s);
    el("circle", { cx, cy, r: R, class: "dw-orbit" }, g);
    const ang = (i) => -Math.PI / 2 + (2 * Math.PI * i) / n;
    const gap = 14 / R;
    for (let i = 0; i < n; i++) {
      const a0 = ang(i) + gap, a1 = ang(i + 1) - gap;
      const p0 = [cx + R * Math.cos(a0), cy + R * Math.sin(a0)], p1 = [cx + R * Math.cos(a1), cy + R * Math.sin(a1)];
      el("path", { d: `M${p0[0].toFixed(1)},${p0[1].toFixed(1)} A${R},${R} 0 0 1 ${p1[0].toFixed(1)},${p1[1].toFixed(1)}`, class: "dw-arc", "marker-end": `url(#${mk})` }, g);
    }
    if (!reducedMotion()) pulseOn(g, `M${cx},${cy - R} A${R},${R} 0 1 1 ${(cx - 0.01).toFixed(2)},${cy - R}`, `${2.4 + n * 0.8}s`, (k * 0.37) % 2, 3.2);
    names.forEach((nm, i) => {
      const c = Math.cos(ang(i)), sn = Math.sin(ang(i));
      const px = cx + R * c, py = cy + R * sn;
      el("path", { d: pathOf(SHAPE.hexagon, SHAPE.hexagon, 0, px, py, 9.5), class: "dw-sh k-code" }, g);
      let t;
      if (big && Math.abs(sn) < 0.92) t = el("text", { x: px + (c > 0 ? 15 : -15), y: py + 4, class: "dw-t s", "text-anchor": c > 0 ? "start" : "end", text: fit(nm, 18) }, g);
      else t = el("text", { x: px, y: sn > -0.5 ? py + 24 : py - 15, class: "dw-t s", "text-anchor": "middle", text: fit(nm, 17) }, g);
      if (nm.length > 17) t.appendChild(el("title", { text: nm }));
    });
    el("text", { x: cx, y: cy + 4, class: "dw-note", "text-anchor": "middle", text: `${n} function${n === 1 ? "" : "s"}` }, g);
    hover(g, () => `<b>A cycle of ${n}</b><br>${names.map(esc).join(" → ")} → ${esc(names[0])}`);
  });
  return `${a.rows.length > rows.length ? `The first ${rows.length} of ${fmt(a.rows.length)} cycles. ` : ""}Each ring is one cycle of calls: follow the arrows and you come back to where you began. A dot runs round each.`;
}

// a dot that runs along a path, from a moment after it is drawn; until then it has no size, wherever it is
function pulseOn(parent, path, dur, delay, r) {
  const dot = el("circle", { r: 0, class: "dw-pulse" }, parent);
  const am = el("animateMotion", { dur, repeatCount: "indefinite", path, begin: "indefinite" }, dot);
  const show = el("set", { attributeName: "r", to: r, begin: "indefinite" }, dot);
  setTimeout(() => { try { am.beginElement(); show.beginElement(); } catch {} }, Math.round(delay * 1000) + 30);
}

// ---- relations: one thing at a time, and bands between folders ------------------------------------------------
function walk(box, a, P) {
  if (a.kind === "graph") { relations(box, a.rows.map((r) => [r.s, r.p, r.o])); return null; }
  const iris = a.vars.filter((v) => P[v].entity);
  const trip = [];
  for (const r of a.rows) for (const v of iris.slice(1)) if (r[iris[0]] && r[v]) trip.push([r[iris[0]], { type: "iri", value: v, label: v }, r[v]]);
  relations(box, trip);
  return null;
}

// ---- a chain: pairs of names that join up ------------------------------------------------------------------------
function chainFits(a, P) {
  const [A, B] = a.vars.filter((v) => P[v].n && !P[v].num && !P[v].growth && !P[v].date);
  if (!A || !B || a.rows.length > 120) return false;
  const sa = new Set(a.rows.map((r) => r[A] && text(r[A]))), sb = new Set(a.rows.map((r) => r[B] && text(r[B])));
  const all = new Set([...sa, ...sb]);
  return all.size <= 40 && [...sb].some((x) => x && sa.has(x));
}
function chain(box, a, P) {
  const [A, B] = a.vars.filter((v) => P[v].n && !P[v].num && !P[v].growth && !P[v].date);
  const nodes = new Map();
  const node = (t) => { const k = text(t); if (!nodes.has(k)) nodes.set(k, { k, t, out: new Set(), in: new Set() }); return nodes.get(k); };
  for (const r of a.rows) if (r[A] && r[B]) { const x = node(r[A]), y = node(r[B]); if (x !== y) { x.out.add(y); y.in.add(x); } }
  // how far each is from where the chain ends: the ends on the right, what reaches them further left
  const depth = new Map();
  const d = (n, seen = new Set()) => {
    if (depth.has(n)) return depth.get(n);
    if (seen.has(n)) return 0;
    seen.add(n);
    let best = 0;
    for (const m of n.out) best = Math.max(best, 1 + d(m, seen));
    seen.delete(n);
    depth.set(n, best);
    return best;
  };
  const N = [...nodes.values()];
  for (const n of N) d(n);
  const maxD = Math.max(...N.map((n) => depth.get(n)));
  const cols = Array.from({ length: maxD + 1 }, () => []);
  for (const n of N) cols[maxD - depth.get(n)].push(n);
  const W = width(box);
  const down = cols.length * 150 > W; // too deep to read across: from the top down instead
  const wide = Math.max(...cols.map((c) => c.length));
  const rowH = 62, padX = Math.min(90, W * 0.14);
  const H = down ? cols.length * 70 + 30 : wide * rowH + 40;
  const s = svg(W, H, `${A} to ${B}, joined up`, box);
  const mk = `dwa${++uid}`;
  const defs = el("defs", {}, s);
  const m = el("marker", { id: mk, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto" }, defs);
  el("path", { d: "M0,0 L10,5 L0,10 z", class: "dw-arrowhead" }, m);
  const colX = (i) => (cols.length === 1 ? W / 2 : padX + ((W - 2 * padX) * i) / (cols.length - 1));
  if (down) cols.forEach((c, i) => c.forEach((n, j) => { n.x = 30 + ((W - 60) * (j + 0.5)) / c.length - (c.length === 1 ? (W - 60) * 0.3 : 0); n.y = 28 + i * 70; n.room = Math.min((W - 60) / c.length, W - n.x - 10); }));
  else cols.forEach((c, i) => c.forEach((n, j) => { n.x = colX(i); n.y = 26 + (H - 40) * ((j + 0.5) / c.length); }));
  const links = el("g", {}, s), front = el("g", {}, s);
  let e = 0;
  for (const n of N) for (const o of n.out) {
    let path;
    if (down) {
      const y1 = n.y + 14, y2 = o.y - 17, dy = Math.max(18, (y2 - y1) / 2);
      path = `M${n.x.toFixed(1)},${y1.toFixed(1)} C${n.x.toFixed(1)},${(y1 + dy).toFixed(1)} ${o.x.toFixed(1)},${(y2 - dy).toFixed(1)} ${o.x.toFixed(1)},${y2.toFixed(1)}`;
    } else {
      const x1 = n.x + 14, x2 = o.x - 16, dx = Math.max(30, (x2 - x1) / 2);
      path = `M${x1.toFixed(1)},${n.y.toFixed(1)} C${(x1 + dx).toFixed(1)},${n.y.toFixed(1)} ${(x2 - dx).toFixed(1)},${o.y.toFixed(1)} ${x2.toFixed(1)},${o.y.toFixed(1)}`;
    }
    const p = el("path", { d: path, class: "dw-link", "marker-end": `url(#${mk})`, pathLength: 1 }, links);
    p.dataset.a = n.k; p.dataset.b = o.k;
    later(() => p.classList.add("on"), 200 + e * 140);
    if (!reducedMotion()) pulseOn(links, path, "2.2s", (e * 0.45) % 2.2, 3.4);
    e++;
  }
  for (const n of N) {
    const end = !n.out.size;
    const g = el("g", { class: `dw-node${end ? " end" : ""}`, tabindex: 0 }, front);
    if (end) el("circle", { cx: n.x, cy: n.y, r: 19, class: "dw-halo" }, g);
    glyph(n.t, n.x, n.y, end ? 13 : 11, g, "", A);
    if (down) el("text", { x: n.x + (end ? 22 : 18), y: n.y + 4, class: "dw-t s", text: fit(text(n.t), Math.max(10, Math.floor((n.room - 40) / 6.6))) }, g);
    else el("text", { x: n.x, y: n.y + (end ? 34 : 30), class: "dw-t s", "text-anchor": "middle", text: fit(text(n.t), 20) }, g);
    const on = (yes) => {
      s.classList.toggle("dw-hl", yes);
      for (const p of links.querySelectorAll(".dw-link")) p.classList.toggle("hot", yes && (p.dataset.a === n.k || p.dataset.b === n.k));
    };
    g.addEventListener("pointerenter", () => on(true)); g.addEventListener("pointerleave", () => on(false));
    g.addEventListener("focus", () => on(true)); g.addEventListener("blur", () => on(false));
    hover(g, () => `<b>${esc(text(n.t))}</b><br>${n.out.size ? `${esc(B)}: ${[...n.out].map((o) => esc(o.k)).join(", ")}` : "where the chain ends"}${n.in.size ? `<br>from ${[...n.in].map((o) => esc(o.k)).join(", ")}` : ""}`);
  }
  return `Each row is an arrow from its <b>${esc(A)}</b> to its <b>${esc(B)}</b>; where one row's ${esc(B)} is another's ${esc(A)}, the arrows join up. Where they end is ${down ? "at the foot" : "on the right"}, circled.`;
}

// ---- a sheet of properties ---------------------------------------------------------------------------------------
function value(t) {
  if (!t) return "";
  if (t.type === "iri") {
    const g = growthOf(t);
    if (g) return `<span class="gc ${g}">${GLABEL[g]}</span>`;
    const href = termHref(t.value);
    return href ? `<a class="term-iri" href="${href}"><code>${esc(shorten(t.value))}</code></a>` : `<span class="term-iri" title="${esc(t.value)}">${esc(text(t))}</span>`;
  }
  if (/#boolean$/.test(t.datatype || "")) return `<span class="dw-bool ${t.value === "true" ? "y" : "n"}">${t.value === "true" ? "yes" : "no"}</span>`;
  if (isNum(t)) return `<b class="dw-num">${fmt(t.value)}</b>`;
  if (isDate(t)) return `<span>${esc(when(t))}</span>`;
  if (/^[0-9a-f]{40,64}$/.test(t.value)) return `<code class="dw-hash" title="${esc(t.value)}">${esc(t.value.slice(0, 12))}…</code>`;
  return `<span class="term-lit">${esc(fit(t.value, 240))}</span>`;
}
function sheet(box, a) {
  const [k, v] = a.vars;
  const by = new Map();
  for (const r of a.rows) { const key = r[k].value; if (!by.has(key)) by.set(key, { t: r[k], vals: [] }); if (r[v]) by.get(key).vals.push(r[v]); }
  box.innerHTML = `<dl class="dw-sheet">${[...by.values()].map(({ t, vals }) => {
    const c = shorten(t.value), m = /^([\w-]+):(.*)$/.exec(c);
    const name = m ? `<span class="p">${esc(m[1])}:</span>${esc(m[2])}` : esc(text(t));
    const href = termHref(t.value);
    return `<div><dt>${glyphHtml(t, 6)}${href ? `<a href="${href}">${name}</a>` : name}</dt><dd>${vals.map(value).join(vals.length > 1 ? " " : "")}</dd></div>`;
  }).join("")}</dl>`;
  return `Each <b>${esc(k)}</b> and its <b>${esc(v)}</b>${[...by.values()].some((x) => x.vals.length > 1) ? ", its values together" : ""}. A digest shows its first twelve characters: point at it for all of them.`;
}

// ---- cards: rows grouped by what repeats ------------------------------------------------------------------------
function groupVar(a, P) {
  if (a.vars.length < 2) return null;
  // the leftmost column whose values repeat enough to make groups worth the name
  return named(a, P).slice(0, 3).find((v) => P[v].distinct <= P[v].n / 1.5 && P[v].distinct <= 60 && P[v].len <= 80) || null;
}
function cards(box, a, P) {
  const gv = groupVar(a, P);
  const rest = a.vars.filter((v) => v !== gv);
  const isN = (v) => a.rows.every((r) => !r[v] || isNum(r[v]));
  const nums = rest.filter(isN);
  const words = rest.filter((v) => !isN(v));
  const titleV = words.filter((v) => P[v].len <= 48).sort((x, y) => (P[y].entity ? 1 : 0) - (P[x].entity ? 1 : 0))[0] || words[0];
  // a kind: few short values that repeat, or a column that says it is one
  const kindV = words.find((v) => v !== titleV && P[v].distinct <= 8 && P[v].len <= 24 && (P[v].distinct < P[v].n * 0.6 || /kind|type|category|class|lang/i.test(v)));
  const textV = words.filter((v) => v !== titleV && v !== kindV && P[v].len > 40);
  const sideV = words.filter((v) => v !== titleV && v !== kindV && P[v].len <= 40);
  const kinds = kindV ? [...new Set(a.rows.map((r) => r[kindV]?.value).filter(Boolean))] : [];
  const groups = new Map();
  for (const r of a.rows) {
    const key = r[gv] ? r[gv].value : "";
    if (!groups.has(key)) groups.set(key, { t: r[gv], items: new Map() });
    const sig = rest.map((v) => r[v]?.value ?? "").join("\u0001");
    const items = groups.get(key).items;
    if (items.has(sig)) items.get(sig).n++; else items.set(sig, { r, n: 1 });
  }
  const MAX = 10;
  box.innerHTML = `<div class="dw-cards">${[...groups.values()].slice(0, 60).map(({ t, items }) => {
    const list = [...items.values()];
    return `<article class="dw-card"><header>${glyphHtml(t, 8, gv)}<b>${t?.type === "iri" && termHref(t.value) ? `<a href="${termHref(t.value)}">${esc(text(t))}</a>` : esc(text(t) || "(none)")}</b><small>${fmt(list.reduce((s, x) => s + x.n, 0))}</small></header><ul>${list.slice(0, MAX).map(({ r, n }) => {
      const k = kindV && r[kindV] ? `<span class="dw-kind c${kinds.indexOf(r[kindV].value) % 5}">${esc(text(r[kindV]))}</span>` : "";
      const nn = nums.map((v) => (r[v] ? `<small class="dw-n">${esc(v)} ${P[v].num ? fmt(r[v].value) : esc(r[v].value)}</small>` : "")).join("");
      const tx = textV.map((v) => (r[v] ? `<q>${esc(fit(text(r[v]), 220))}</q>` : "")).join("");
      const side = sideV.map((v) => (r[v] ? `<span class="dw-side" title="${esc(v)}">${esc(fit(text(r[v]), 60))}</span>` : "")).join("");
      return `<li>${titleV ? `${kindV && r[kindV] && kindOf(r[kindV]).cls === "k-code" ? glyphHtml(r[kindV], 6) : glyphHtml(r[titleV], 6, titleV)}<span class="dw-it">${r[titleV] ? value(r[titleV]) : ""}</span>` : ""}${side}${k}${nn}${n > 1 ? `<small class="dw-x">×${n}</small>` : ""}${tx}</li>`;
    }).join("")}${list.length > MAX ? `<li class="more">and ${fmt(list.length - MAX)} more: the table has them all</li>` : ""}</ul></article>`;
  }).join("")}</div>`;
  return `The rows grouped by their <b>${esc(gv)}</b>: ${fmt(groups.size)} card${groups.size === 1 ? "" : "s"}${groups.size > 60 ? ", the first 60 shown" : ""}${kindV ? `, each ${esc(kindV)} in its colour` : ""}. A row that repeats shows once, with how many times.`;
}

// ---- a timeline --------------------------------------------------------------------------------------------------
function timeline(box, a, P) {
  const dv = a.vars.find((v) => P[v].date);
  const head = named(a, P).find((v) => P[v].len > 3) || named(a, P)[0];
  const rest = a.vars.filter((v) => v !== dv && v !== head);
  const ev = new Map();
  for (const r of a.rows) {
    const key = `${r[dv]?.value}\u0001${head ? r[head]?.value : ""}`;
    if (!ev.has(key)) ev.set(key, { r, more: new Map() });
    for (const v of rest) if (r[v]) ev.get(key).more.set(r[v].value, r[v]);
  }
  const list = [...ev.values()].slice(0, 80);
  box.innerHTML = `<ol class="dw-time">${list.map(({ r, more }) => `<li><time datetime="${esc(r[dv].value)}">${esc(when(r[dv]))}</time>${head && r[head] ? `<b>${esc(text(r[head]))}</b>` : ""}${more.size ? `<span class="dw-chips">${[...more.values()].slice(0, 24).map((t) => `<span class="dw-chip">${glyphHtml(t, 6, rest[0])}${esc(text(t))}</span>`).join("")}${more.size > 24 ? `<span class="dw-chip">+${more.size - 24}</span>` : ""}</span>` : ""}</li>`).join("")}</ol>`;
  return `${head ? `Each <b>${esc(head)}</b>` : "Each row"} ${/^(at|on|when|time|date|dated)$/i.test(dv) ? "at its time" : `at its <b>${esc(dv)}</b>`}, in the answer's order${rest.length ? `, with its ${rest.map(esc).join(" and ")} below` : ""}.`;
}

// ---- a list ------------------------------------------------------------------------------------------------------
function list(box, a) {
  const [v] = a.vars;
  box.innerHTML = `<div class="dw-chips big">${a.rows.slice(0, 400).map((r) => (r[v] ? `<span class="dw-chip">${glyphHtml(r[v], 7, v)}${value(r[v])}</span>` : "")).join("")}</div>`;
  return `Each <b>${esc(v)}</b> in the answer${a.rows.length > 400 ? `: the first 400 of ${fmt(a.rows.length)}` : ""}.`;
}
