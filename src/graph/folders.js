// The folders of ontosys's own code, two ways at once: a map (each folder as large as its functions, cut into its
// files, coloured by the worst growth any of them states) and a column of the same folders with an arc for every pair
// that call each other, as thick as the calls, flowing from caller to callee. Pointing at a folder in either lights
// its calls in and out in both; while nobody points, the folders take turns by themselves.
import { el, svg, clear, tip, fit, fmt, esc } from "../site/svg.js";
import { treemap } from "../site/treemap.js";
import { whileSeen, whenSeen } from "../site/scene.js";
import { G, glabel, atWidth } from "./data.js";

const A = G.areas;
const hrefOf = (ai, file) => `#area=${encodeURIComponent(A[ai].area)}${file != null ? `&file=${file}` : ""}`;

export function mountFolders() {
  const fig = document.getElementById("g-folders");
  const tmHost = document.getElementById("g-tm");
  const arcHost = document.getElementById("g-arcs");
  const cap = document.getElementById("g-fold-cap");
  if (!fig) return;
  let cur = -1, user = false, idleAt = 0;
  const views = { tm: null, arcs: null };

  function light(ai, from) {
    cur = ai;
    views.tm?.light(ai);
    views.arcs?.light(ai);
    if (ai < 0) return;
    const a = A[ai];
    const outF = G.flows.filter((f) => f[0] === ai).sort((p, q) => q[2] - p[2]);
    const inF = G.flows.filter((f) => f[1] === ai).sort((p, q) => q[2] - p[2]);
    const outTo = outF.length ? `${fmt(a.out)} out to ${outF.length === 1 ? "one folder" : `${outF.length} folders`} (most to <b>${esc(A[outF[0][1]].short)}</b>, ${fmt(outF[0][2])})` : "none out to other folders";
    const inFrom = inF.length ? `${fmt(a.in)} in from ${inF.length === 1 ? "one folder" : `${inF.length} folders`} (most from <b>${esc(A[inF[0][0]].short)}</b>, ${fmt(inF[0][2])})` : "none in from other folders";
    cap.innerHTML = `<b>${esc(a.area)}</b>: ${fmt(a.fns)} functions in ${fmt(a.files)} file${a.files === 1 ? "" : "s"} (${esc(a.langs.join(", "))}), worst stated growth ${a.worst ? glabel(a.worst) : "none"}. Calls: ${fmt(a.internal)} inside it, ${outTo}, ${inFrom}. <a href="${hrefOf(ai)}">Open ${esc(a.short)}</a>`;
    if (from !== "auto") { user = true; idleAt = Date.now(); }
  }

  atWidth(tmHost, (w) => { views.tm = drawTreemap(tmHost, w, light); if (cur >= 0) views.tm.light(cur); });
  atWidth(arcHost, (w) => { views.arcs = drawArcs(arcHost, w, light); if (cur >= 0) views.arcs.light(cur); });
  fig.addEventListener("pointerleave", () => { user = false; tip(null); });
  // the folders with calls across folders take turns, the busiest first
  const turn = [...A.keys()].filter((i) => A[i].in + A[i].out > 0).sort((p, q) => (A[q].in + A[q].out) - (A[p].in + A[p].out));
  let k = -1;
  whenSeen(fig, () => fig.classList.add("seen"));
  whileSeen(fig, () => { if (user && Date.now() - idleAt < 9000) return; user = false; k = (k + 1) % turn.length; light(turn[k], "auto"); }, 2600);
}

function drawTreemap(host, W, light) {
  clear(host);
  const H = W < 560 ? Math.round(W * 0.95) : 560;
  const s = svg(W, H, "ontosys's own code, folder by folder and file by file, sized by functions and coloured by the worst growth stated", host);
  s.classList.add("g-tm-svg");
  const cells = treemap(A.map((a, i) => ({ ...a, i })), 1, 1, W - 2, H - 2, (d) => d.fns);
  const groups = new Map();
  for (const c of cells) {
    const a = c.d, ai = a.i;
    const g = el("a", { href: hrefOf(ai), class: "g-tm-cell", "aria-label": `${a.area}: ${a.fns} functions` }, s);
    groups.set(ai, g);
    const files = G.files.map((f, fi) => ({ f, fi })).filter((x) => x.f[1] === ai);
    const pad = 2;
    const inner = treemap(files, c.x + pad, c.y + pad, Math.max(0, c.w - 2 * pad), Math.max(0, c.h - 2 * pad), (d) => d.f[3]);
    for (const fc of inner) {
      const [path, , lang, n, worst, cg] = fc.d.f;
      const r = el("rect", { x: fc.x + 0.5, y: fc.y + 0.5, width: Math.max(0, fc.w - 1), height: Math.max(0, fc.h - 1), rx: 2, class: `g-tm-f gf-${worst || "none"}`, "data-file": fc.d.fi }, g);
      r.addEventListener("pointermove", (e) => tip(`<b>${esc(path)}</b><br>${fmt(n)} functions (${esc(lang)}), cognitive complexity summed ${fmt(cg)}<br>worst stated growth: ${worst ? glabel(worst) : "none stated"}<br><small>click to open its functions</small>`, e.clientX, e.clientY));
    }
    el("rect", { x: c.x + 0.5, y: c.y + 0.5, width: Math.max(0, c.w - 1), height: Math.max(0, c.h - 1), rx: 4, class: "g-tm-box" }, g);
    if (c.w > 58 && c.h > 26) {
      el("text", { x: c.x + 8, y: c.y + 18, class: "t b g-tm-t", text: fit(a.short, Math.floor((c.w - 12) / 7.2)) }, g);
      if (c.h > 46 && c.w > 70) el("text", { x: c.x + 8, y: c.y + 33, class: "t s g-tm-s", text: `${fmt(a.fns)} functions` }, g);
    }
    g.addEventListener("pointerenter", () => light(ai));
    g.addEventListener("focus", () => light(ai));
    g.addEventListener("pointerleave", () => tip(null));
    // a click on a file opens the folder at that file
    g.addEventListener("click", (e) => { const fi = e.target.getAttribute?.("data-file"); if (fi != null) { e.preventDefault(); location.hash = hrefOf(ai, +fi).slice(1); } });
  }
  return { light: (ai) => { for (const [k, g] of groups) { g.classList.toggle("on", k === ai); g.classList.toggle("off", ai >= 0 && k !== ai); } } };
}

function drawArcs(host, W, light) {
  clear(host);
  const n = A.length, rowH = W < 560 ? 26 : 25.5, top = 18;
  const H = Math.round(top * 2 + (n - 1) * rowH + 6);
  const s = svg(W, H, "ontosys's folders in a column, with an arc for each pair of folders that call each other, as thick as the calls", host);
  s.classList.add("g-arc-svg");
  const ax = Math.min(190, Math.round(W * 0.44));
  const pos = new Map(G.order.map((ai, k) => [ai, top + k * rowH]));
  const span = Math.max(...G.flows.map(([a, b]) => Math.abs(pos.get(a) - pos.get(b))), 1);
  const room = W - ax - 14;
  const arcs = el("g", { class: "g-arcs-e" }, s);
  const nums = el("g", { class: "g-arcs-n" }, s);
  const paths = G.flows.map(([a, b, w]) => {
    const ya = pos.get(a), yb = pos.get(b);
    const down = yb > ya;
    const dx = Math.max(22, (Math.abs(yb - ya) / span) * room * (down ? 1 : 0.72));
    const d = `M${ax},${ya} C${ax + dx * 1.33},${ya} ${ax + dx * 1.33},${yb} ${ax},${yb}`;
    const p = el("path", { d, class: "g-arc", "stroke-width": (1 + Math.sqrt(w) * 0.55).toFixed(2) }, arcs);
    return { a, b, w, p };
  });
  const rows = new Map();
  for (const ai of G.order) {
    const a = A[ai], y = pos.get(ai);
    const g = el("a", { href: hrefOf(ai), class: "g-arc-row", "aria-label": `${a.area}: ${a.fns} functions, ${a.out} calls out, ${a.in} in` }, s);
    el("rect", { x: 0, y: y - rowH / 2, width: ax + 4, height: rowH, class: "g-arc-hit" }, g);
    const t = el("text", { x: ax - 16, y: y + 4, class: "t g-arc-t e2" }, g);
    el("tspan", { text: fit(a.short, Math.max(8, Math.floor((ax - 60) / 6.6))) }, t);
    el("tspan", { class: "g-arc-c", dx: 6, text: fmt(a.fns) }, t);
    el("circle", { cx: ax, cy: y, r: (2.5 + Math.sqrt(a.fns) * 0.3).toFixed(1), class: `g-arc-dot gf-${a.worst || "none"}` }, g);
    g.addEventListener("pointerenter", () => light(ai));
    g.addEventListener("focus", () => light(ai));
    rows.set(ai, g);
  }
  return {
    light(ai) {
      clear(nums);
      const per = new Map();
      for (const q of paths) {
        const out = q.a === ai, inn = q.b === ai;
        q.p.classList.toggle("out", out); q.p.classList.toggle("in", inn); q.p.classList.toggle("dim", ai >= 0 && !out && !inn);
        if (out || inn) { const k = out ? q.b : q.a; const v = per.get(k) || { out: 0, in: 0 }; if (out) v.out += q.w; else v.in += q.w; per.set(k, v); }
      }
      // the counts sit beside each partner folder: calls to it, calls from it
      for (const [k, v] of per) {
        const y = pos.get(k);
        let x = ax + 12;
        const g = el("g", { class: "g-arc-num" }, nums);
        for (const [n, cls, sign] of [[v.out, "g-num-out", "→"], [v.in, "g-num-in", "←"]]) {
          if (!n) continue;
          const label = `${sign} ${fmt(n)}`, w = label.length * 6.4 + 10;
          el("rect", { x, y: y - 8.5, width: w, height: 17, rx: 8.5, class: cls }, g);
          el("text", { x: x + 5, y: y + 4, class: "t s g-num-t", text: label }, g);
          x += w + 4;
        }
      }
      s.classList.toggle("lit", ai >= 0);
      for (const [k, g] of rows) { g.classList.toggle("on", k === ai); g.classList.toggle("partner", ai >= 0 && G.flows.some((f) => (f[0] === ai && f[1] === k) || (f[1] === ai && f[0] === k))); }
    },
  };
}
