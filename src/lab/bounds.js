// 4. Loop bounds. Each loop's bound class, as how many times it runs while n grows: a constant, log n, n, at most n,
// until an event, or not fixed by the text. The real loops of each class come from the complexity build; the browser
// asks the build whether every loop of the last two classes is the one that stopped its function's bound.
import { el, svg, clear, fit } from "../site/svg.js";
import { reducedMotion } from "../site/scene.js";
import { $, h, escH, fmtN, player, liveCheck, chips, range, narrow, onLayout, firstSeen } from "./kit.js";
import data from "../data/gen/lab.json";

const B = Object.fromEntries(data.bounds.map((b) => [b.id, b]));
const constant = +(B.ConstantBound.examples.find((e) => /^\d+$/.test(e.expr || ""))?.expr ?? 3);
const constFrom = B.ConstantBound.examples.find((e) => +e.expr === constant);
const ORDER = ["ConstantBound", "HalvingBound", "SizeBound", "SentinelBound", "Unbounded", "UnknownBound"];
const ROW = {
  ConstantBound: { cls: "c", runs: () => constant, read: "O(1)", short: `${constant}, as written`, say: `runs a fixed number of times whatever the input: its bound is a constant as a whole (a literal, or an ALL_CAPS name taken as one). ${constFrom ? `Here ${constant}, from <code>${escH(constFrom.fn)}</code>. ` : ""}The estimate counts it as O(1).` },
  HalvingBound: { cls: "h", runs: (n) => Math.floor(Math.log2(Math.max(1, n))) + 1, read: "O(log n)", short: "⌊log₂ n⌋ + 1", say: "halves what is left on each pass (or doubles towards the bound), as a binary search does: log₂ n passes. The estimate counts it as O(log n)." },
  SizeBound: { cls: "s", runs: (n) => n, read: "O(n)", short: "n", say: "runs once per element of a size it reads: a collection it iterates, or a count it steps towards by a constant while the bound does not move. The estimate counts it as O(n) in that size." },
  SentinelBound: { cls: "t", runs: (n) => n, read: "O(n)", short: "at most n", say: "runs until a value it reads is an end marker (<code>None</code>, <code>null</code>, <code>0</code>, <code>'\\0'</code>…), and each pass advances what it reads (<code>next()</code>, <code>pop()</code>, a step): at most once per element. The estimate counts it like a size: O(n)." },
  Unbounded: { cls: "u", runs: () => Infinity, read: "no bound", short: "until an event", say: "has no condition at all (<code>loop { }</code>, <code>while true</code>). In ontosys's words it “runs until an event, so its cost depends on events, not input size”: it stops the bound, as an <code>UnboundedLoop</code> blocker." },
  UnknownBound: { cls: "k", runs: () => NaN, read: "no bound", short: "not fixed", say: "has a condition whose bound the text does not fix: a work list popped until it is empty while the body may push to it, a pointer followed until it runs out. It stops the bound, as a <code>DataDependentLoop</code> blocker: “a loop whose bound the text does not fix”." },
};
const toN = (v) => Math.max(1, Math.round(Math.pow(10, v)));

function draw(host) {
  clear(host);
  const down = narrow(host);
  const W = down ? 360 : 960;
  const ch = down ? { x: 46, y: 20, w: 296, h: 170 } : { x: 70, y: 34, w: 440, h: 250 };
  const rows = down ? { x: 8, y: 232, w: 344, rh: 50 } : { x: 560, y: 34, w: 390, rh: 44 };
  const H = down ? rows.y + ORDER.length * rows.rh + 8 : 330;
  const s = svg(W, H, "How many times each kind of loop runs as n grows: a constant, log n, n, at most n, until an event, or not fixed by the text.", host);
  // the chart: log n across, log of the iterations up
  const X = (n) => ch.x + (Math.log10(n) / 6) * ch.w, Y = (r) => ch.y + ch.h - (Math.log10(Math.max(1, r)) / 6) * ch.h;
  for (let d = 0; d <= 6; d++) {
    const lab = ["1", "10", "100", "1k", "10k", "100k", "1M"][d];
    el("line", { x1: X(10 ** d), x2: X(10 ** d), y1: ch.y, y2: ch.y + ch.h, class: "grid" }, s);
    el("line", { x1: ch.x, x2: ch.x + ch.w, y1: Y(10 ** d), y2: Y(10 ** d), class: "grid" }, s);
    if (!down || d % 2 === 0) el("text", { x: X(10 ** d), y: ch.y + ch.h + 14, class: "t s c", text: lab }, s);
    if (!down || d % 2 === 0) el("text", { x: ch.x - 6, y: Y(10 ** d) + 3.5, class: "t s e2", text: lab }, s);
  }
  el("text", { x: ch.x + ch.w, y: ch.y + ch.h + 28, class: "t s e2", text: "n, the size the input grows to →" }, s);
  el("text", { x: ch.x - (down ? 40 : 60), y: ch.y - 10, class: "t s", text: "passes through the loop" }, s);
  const curves = {};
  for (const id of ["ConstantBound", "HalvingBound", "SizeBound", "SentinelBound"]) {
    const pts = Array.from({ length: 121 }, (_, i) => { const n = 10 ** (i / 20); return `${X(n).toFixed(1)},${Y(ROW[id].runs(n)).toFixed(1)}`; });
    curves[id] = el("polyline", { points: pts.join(" "), class: `bd-curve b-${ROW[id].cls}` }, s);
  }
  const mark = el("line", { y1: ch.y, y2: ch.y + ch.h, class: "bd-mark" }, s);
  const dots = Object.fromEntries(Object.keys(curves).map((id) => [id, el("circle", { r: 5, class: `bd-dot b-${ROW[id].cls}` }, s)]));
  // the rows: each class with its count for this n
  const rowEls = {};
  ORDER.forEach((id, i) => {
    const y = rows.y + i * rows.rh, r = ROW[id], b = B[id];
    const g = el("g", { class: "bd-row", "data-id": id }, s);
    el("rect", { x: rows.x, y, width: rows.w, height: rows.rh - 6, rx: 8, class: "bd-rowr" }, g);
    el("rect", { x: rows.x, y, width: 5, height: rows.rh - 6, rx: 2, class: `bd-tag b-${r.cls}` }, g);
    el("text", { x: rows.x + 14, y: y + 16, class: "t b", text: id }, g);
    const ex = b.examples[0];
    el("text", { x: rows.x + 14, y: y + 31, class: "t s", text: fit(ex ? `${ex.expr ?? "loop { … }"} · ${ex.fn}` : "none in this build", down ? 34 : 40) }, g);
    const val = el("text", { x: rows.x + rows.w - 12, y: y + 17, class: "t m b e2 bd-val", text: "" }, g);
    el("text", { x: rows.x + rows.w - 12, y: y + 31, class: "t s e2", text: r.read }, g);
    // a lap: a dot round a ring, as fast as the loop has passes to make
    const cx = rows.x + rows.w - (down ? 118 : 128), cy = y + (rows.rh - 6) / 2;
    el("circle", { cx, cy, r: 10, class: `bd-lap b-${r.cls}${id === "UnknownBound" ? " dash" : ""}` }, g);
    const lap = el("circle", { cx: cx + 10, cy, r: 3, class: `bd-lapdot b-${r.cls}` }, g);
    rowEls[id] = { g, val, lap, cx, cy, a: i * 0.7 };
  });
  return {
    set(n, on) {
      const x = X(n);
      mark.setAttribute("x1", x); mark.setAttribute("x2", x);
      for (const [id, d] of Object.entries(dots)) { d.setAttribute("cx", x.toFixed(1)); d.setAttribute("cy", Y(ROW[id].runs(n)).toFixed(1)); }
      for (const id of ORDER) {
        const v = ROW[id].runs(n);
        rowEls[id].val.textContent = Number.isNaN(v) ? "?" : Number.isFinite(v) ? fmtN(v) : "∞";
        rowEls[id].g.classList.toggle("on", id === on);
        rowEls[id].g.classList.toggle("dim", !!on && id !== on);
        curves[id]?.classList.toggle("dim", !!on && id !== on);
      }
    },
    spin(dt, n) {
      for (const id of ORDER) {
        const v = ROW[id].runs(n), r = rowEls[id];
        const speed = Number.isNaN(v) ? 0.15 * (1 + Math.sin(r.a * 3)) : Number.isFinite(v) ? 0.4 + Math.log10(v + 1) * 0.9 : 7;
        r.a += dt * speed * Math.PI;
        r.lap.setAttribute("cx", (r.cx + 10 * Math.cos(r.a)).toFixed(1)); r.lap.setAttribute("cy", (r.cy + 10 * Math.sin(r.a)).toFixed(1));
      }
    },
  };
}

function mount(host, pick, loopsHost, checkHost) {
  const svgHost = h("div", { class: "lab-svg" });
  const knobs = h("div", { class: "lab-knobs" });
  host.append(svgHost, knobs);
  let v = 3, on = "SizeBound", fig = draw(svgHost);
  const reduce = reducedMotion();
  const nR = range("n", { min: 0, max: 6, step: 0.05, value: v, show: (x) => fmtN(toN(x)), oninput: (x) => { pl.hold(); v = x; fig.set(toN(v), on); if (pl.st.i < 0) select(on, true); } });
  knobs.append(h("div", { class: "ctrl" }, nR.el, h("span", { class: "note", text: "slide it, or let it grow by itself" })));
  const setPick = chips(pick, ORDER.map((id) => [id, `${id} <small>${fmtN(B[id].count)}</small>`, B[id].label]), (id) => { pl.hold(); select(id, true); });
  function select(id, held) {
    on = id;
    setPick(id);
    fig.set(toN(v), on);
    const b = B[id];
    pl.st.setCap(`<b>${escH(id)}</b> (${escH(b.label)}) ${ROW[id].say}`);
    loopsHost.innerHTML = `<p class="note">${b.count ? `${fmtN(b.count)} loop${b.count === 1 ? "" : "s"} of this class in the complexity build (${fmtN(b.self)} in ontosys as a whole). Real ones, with the bound as written:` : `None in the complexity build. ontosys as a whole has ${fmtN(b.self)} (from this site's record of its own build).`}</p>${b.examples.length ? `<ul class="lab-list">${b.examples.map((e) => `<li><code>${escH(e.expr ?? "loop { … }")}</code> <span>in <a href="${escH(e.src)}" rel="noopener"><code>${escH(e.fn)}</code></a>, ${escH(e.file)}:${e.line}${e.depth > 1 ? `, ${e.depth} loops deep` : ""}</span></li>`).join("")}</ul>` : ""}`;
    void held;
  }
  const steps = ORDER.map((id) => ({ dwell: 5200, cap: null, at() { select(id, false); } }));
  let t = 0;
  const pl = player(host, {
    steps,
    frame(_, dt) {
      if (!pl.held) { t += dt; v = 3 - 3 * Math.cos((t / 14) * 2 * Math.PI); nR.set(+v.toFixed(2)); fig.set(toN(v), on); }
      fig.spin(dt, toN(v));
    },
  });
  host.insertBefore(knobs, host.querySelector(".scene-bar"));
  onLayout(svgHost, () => { fig = draw(svgHost); fig.set(toN(v), on); fig.spin(0, toN(v)); });
  fig.set(toN(v), on);
  fig.spin(0, toN(v));
  if (reduce) select(on, true);
  const check = liveCheck(checkHost, { build: "complexity", what: "for every loop and the blockers at its line" });
  firstSeen(host, () => {
    if (pl.st.i < 0 && !pl.held) pl.go(0);
    const q = `SELECT ?bound (COUNT(?loop) AS ?loops) (COUNT(?b) AS ?blocked) WHERE {
  ?loop a code:Loop ; code:boundClass ?bound ; code:inFunction ?f ; code:startLine ?line .
  OPTIONAL {
    ?e code:estimates ?f ; code:hasBlocker ?b .
    ?b code:startLine ?line ; code:reason ?r .
    FILTER(?r IN (code:DataDependentLoop, code:UnboundedLoop))
  }
} GROUP BY ?bound`;
    check.run(q, (a) => {
      const by = Object.fromEntries(a.rows.map((r) => [r.bound.value.replace(/^.*#/, ""), { loops: +r.loops.value, blocked: +r.blocked.value }]));
      const get = (id) => by[id] || { loops: 0, blocked: 0 };
      const counts = ORDER.every((id) => get(id).loops === B[id].count);
      const stops = get("UnknownBound").blocked === get("UnknownBound").loops && get("Unbounded").blocked === get("Unbounded").loops;
      const others = ["ConstantBound", "HalvingBound", "SizeBound", "SentinelBound"].every((id) => get(id).blocked === 0);
      return {
        ok: counts && stops && others,
        html: `${get("UnknownBound").blocked} of ${get("UnknownBound").loops} <code>UnknownBound</code> loops have a <code>DataDependentLoop</code> blocker at their line, ${get("Unbounded").blocked} of ${get("Unbounded").loops} <code>Unbounded</code> ones an <code>UnboundedLoop</code> blocker, and no loop of the other ${fmtN(["ConstantBound", "HalvingBound", "SizeBound", "SentinelBound"].reduce((s, id) => s + get(id).loops, 0))} stops a bound${counts ? "; the counts are the figure's" : "; the counts differ from the figure"}.`,
      };
    });
  });
}

const host = $("bd-fig");
if (host) mount(host, $("bd-pick"), $("bd-loops"), $("bd-check"));
