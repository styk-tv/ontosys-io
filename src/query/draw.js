// An answer drawn: a graph answer (CONSTRUCT, DESCRIBE), or rows that relate IRIs, as a walk from one thing to the
// next and as bands between folders (./walk.js); a count by label as bars. Anything else says so and leaves it to the table.
import { el, svg, clear, fit, tip, esc, fmt, GLABEL } from "../site/svg.js";
import { shorten } from "../os/client.js";
import { reducedMotion } from "../site/scene.js";
import { relations } from "./walk.js";

const isNum = (t) => t && t.type === "literal" && /#(integer|decimal|double|float|long|int)$/.test(t.datatype);
const growthOf = (t) => (t && t.type === "iri" ? (/^https:\/\/ontosys\.io\/ns\/code#(O1|OLogN|ON|ONLogN|ON2|ON3|ONK|OExp)$/.exec(t.value) || [])[1] : null);
const name = (t) => (t.type === "iri" ? t.label || shorten(t.value).replace(/^…\//, "") : t.value);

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
// a graph is drawn as an explainer, one thing at a time, and as bands between folders: see ./walk.js
const graph = (host, triples) => relations(host, triples);
