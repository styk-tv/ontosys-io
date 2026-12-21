// 1. Loops through calls. A chain of functions, each with its loops; each call sits inside some of its caller's loops.
// The rule ontosys's vocabulary states for code:transitiveLoopDepth: the maximum, over the body, of the loops around a
// call plus the callee's own value. Worked here for a chain you build (the rule), then drawn the same way for real chains
// from the builds (the graph's answer), with the browser asking the build for the numbers and checking them.
import { el, svg, clear, fit, arrow } from "../site/svg.js";
import { reducedMotion } from "../site/scene.js";
import { $, h, escH, fmtN, pill, sup, player, liveCheck, chips, range, firstSeen, narrow, onLayout } from "./kit.js";
import data from "../data/gen/lab.json";

const NAMES = ["f", "g", "h", "k", "m"];
const classOf = (d) => (d <= 0 ? "O1" : d === 1 ? "ON" : d === 2 ? "ON2" : d === 3 ? "ON3" : "ONK");
const power = (d) => (d <= 0 ? "O(1)" : d === 1 ? "O(n)" : `O(n${sup(d)})`);
const times = (e) => (e <= 0 ? "×1" : e === 1 ? "×n" : `×n${sup(e)}`);

// depth and how often each body runs, from the loops and where the calls sit
export function work(fns) {
  let c = 0;
  const out = fns.map((f, i) => {
    const r = { calledExp: c, bodyExp: c + f.L };
    if (i < fns.length - 1) c += f.around;
    return r;
  });
  // the depth of each, from the last up: max(own nesting, loops around the call + callee's depth)
  for (let i = fns.length - 1; i >= 0; i--) out[i].D = i === fns.length - 1 ? fns[i].L : Math.max(fns[i].L, fns[i].around + out[i + 1].D);
  return out;
}

// ---- drawing a chain, across (wide) or down (narrow) ----
function drawChain(host, fns, { real = false, n = 4 } = {}) {
  clear(host);
  const k = fns.length, down = narrow(host);
  const w = work(fns);
  const bh = 232, gap = down ? 74 : 60;
  const W = down ? 360 : 960;
  const bw = down ? 300 : Math.min(250, (W - 32 - (k - 1) * gap) / k);
  const x0 = down ? 30 : (W - (k * bw + (k - 1) * gap)) / 2;
  const top = 40;
  const H = down ? top + k * bh + (k - 1) * gap + 70 : top + bh + 66;
  const s = svg(W, H, real ? `A chain of ${k} real functions: ${fns.map((f) => f.name).join(" calls ")}. Depth through calls ${fns[0].D ?? w[0].D}.` : `A chain of ${k} function${k > 1 ? "s" : ""}, its loops and its calls; depth through calls ${w[0].D}.`, host);
  s.classList.add("chain-svg");
  const mk = arrow(s, `ch-arr-${real ? "r" : "t"}`, "e");
  const gE = el("g", {}, s), gB = el("g", {}, s), gD = el("g", {}, s);
  const rings = [], edges = [];
  const box = (i) => ({ x: down ? x0 : x0 + i * (bw + gap), y: down ? top + i * (bh + gap) : top });
  const pills = [];
  fns.forEach((f, i) => {
    const { x, y } = box(i);
    const D = f.D ?? w[i].D;
    const g = el("g", { class: "ch-fn" }, gB);
    el("rect", { x, y, width: bw, height: bh, rx: 12, class: "ch-box" }, g);
    el("text", { x: x + 12, y: y + 20, class: "t m b ch-name", text: fit(f.name, Math.floor((bw - 20) / 7.9)) }, g);
    el("text", { x: x + 12, y: y + 35, class: "t s", text: f.sub ? fit(f.sub, Math.floor((bw - 20) / 5.6)) : `${f.L} loop${f.L === 1 ? "" : "s"} nested` }, g);
    // the loops, as nested rings
    const L = f.L;
    let innerTop = y + 46, innerBottom = y + bh - 36;
    for (let j = 1; j <= L; j++) {
      const rx = x + 10 + (j - 1) * 10, rw = bw - 20 - (j - 1) * 20;
      const rt = y + 46 + (j - 1) * 15, rb = y + bh - 36 - (j - 1) * 24;
      const d = `M${rx + 9},${rt} H${rx + rw - 9} Q${rx + rw},${rt} ${rx + rw},${rt + 9} V${rb - 9} Q${rx + rw},${rb} ${rx + rw - 9},${rb} H${rx + 9} Q${rx},${rb} ${rx},${rb - 9} V${rt + 9} Q${rx},${rt} ${rx + 9},${rt} Z`;
      const p = el("path", { d, class: `ch-ring d${Math.min(j, 4)}` }, g);
      const lab = f.ringLabels?.[j - 1] ?? "loop over n";
      el("text", { x: rx + 7, y: rt + 11, class: "t s ch-ringt", text: fit(lab, Math.floor((rw - 12) / 5.9)) }, g);
      const dot = el("circle", { r: 3.6, class: "ch-dot" }, gD);
      rings.push({ path: p, dot, len: 0, speed: 0.22 * Math.pow(1.55, w[i].calledExp + j), phase: (i * 0.37 + j * 0.21) % 1 });
      innerTop = rt; innerBottom = rb;
    }
    // where the call to the next sits: inside `around` of the rings
    if (i < k - 1) {
      const a = Math.min(f.around, L);
      let py;
      if (L === 0 || a === 0) py = y + bh - 18;
      else if (a === L) py = (innerTop + 14 + innerBottom) / 2;
      else py = y + bh - 36 - a * 24 + 12;
      const pw = Math.min(bw - 34, 112), px = x + bw / 2 - pw / 2;
      const pg = el("g", { class: "ch-call" }, g);
      el("rect", { x: px, y: py - 9, width: pw, height: 18, rx: 9, class: "ch-pill" }, pg);
      el("text", { x: x + bw / 2, y: py + 4, class: "t m c ch-pillt", text: fit(`calls ${fns[i + 1].name}`, Math.floor(pw / 6.4)) }, pg);
      pills.push({ px, py, pw });
    } else {
      el("circle", { cx: x + bw / 2, cy: L ? (innerTop + 14 + innerBottom) / 2 : y + bh / 2 + 10, r: 6, class: "ch-work" }, g);
    }
    // the rule, with the numbers
    const tx = down ? x + 4 : x + 2, ty = y + bh + 18;
    const formula = i === k - 1 ? `depth ${D}: its own loops` : `depth ${D} = max(${L}, ${f.around} + ${fns[i + 1].D ?? w[i + 1].D})`;
    el("text", { x: tx, y: ty, class: "t m ch-formula", text: formula }, g);
    if (!real) el("text", { x: tx, y: ty + 15, class: "t s ch-runs", "data-i": i, text: "" }, g);
  });
  // the calls between them
  for (let i = 0; i < k - 1; i++) {
    const a = box(i), b = box(i + 1), p = pills[i];
    let d, lx, ly;
    if (down) {
      const sx = p.px + p.pw - 14, sy = p.py + 9, ex = b.x + bw * 0.78, ey = b.y - 3;
      d = `M${sx},${sy} C${sx},${sy + 70} ${ex},${ey - 50} ${ex},${ey}`;
      lx = ex + 10; ly = b.y - 26;
    } else {
      const sx = p.px + p.pw, sy = p.py, ex = b.x - 3, ey = b.y + 26;
      const mx = (sx + ex) / 2;
      d = `M${sx},${sy} C${mx + 10},${sy} ${ex - 26},${ey} ${ex},${ey}`;
      lx = (a.x + bw + b.x) / 2; ly = top + 12;
    }
    const e = el("path", { d, class: "e strong ch-edge", "marker-end": mk }, gE);
    const exp = fns[i].around;
    el("text", { x: lx, y: ly, class: `t m b ${down ? "" : "c"} ch-times`, text: times(exp) }, gE);
    const count = 1 + 2 * Math.min(4, w[i + 1].calledExp);
    const dots = Array.from({ length: count }, () => el("circle", { r: 3.2, class: "ch-flow" }, gD));
    edges.push({ path: e, dots, len: 0 });
  }
  for (const r of rings) r.len = r.path.getTotalLength();
  for (const e of edges) e.len = e.path.getTotalLength();
  const runs = [...s.querySelectorAll(".ch-runs")];
  const fig = {
    w, rings, edges,
    setN(nv) {
      for (const t of runs) {
        const i = +t.dataset.i;
        const called = Math.pow(nv, w[i].calledExp), body = Math.pow(nv, w[i].bodyExp);
        t.textContent = fns[i].L ? `runs ${fmtN(called)}×, inner body ${fmtN(body)}×` : `runs ${fmtN(called)}×`;
      }
    },
    frame(t) {
      for (const r of rings) {
        const q = r.path.getPointAtLength((((r.phase + t * r.speed) % 1) + 1) % 1 * r.len);
        r.dot.setAttribute("cx", q.x.toFixed(1)); r.dot.setAttribute("cy", q.y.toFixed(1));
      }
      for (const e of edges) {
        e.dots.forEach((dot, j) => {
          const u = (t * 0.42 + j / e.dots.length) % 1;
          const q = e.path.getPointAtLength(u * e.len);
          dot.setAttribute("cx", q.x.toFixed(1)); dot.setAttribute("cy", q.y.toFixed(1));
        });
      }
    },
  };
  fig.setN(n);
  fig.frame(0);
  return fig;
}

// ---- the toy: a chain you build ----
function mountToy(host) {
  const svgHost = h("div", { class: "lab-svg" });
  const result = h("p", { class: "lab-result", "aria-live": "polite" });
  const knobs = h("div", { class: "lab-knobs" });
  host.append(svgHost, result, knobs);
  let fns = [{ name: "f", L: 1, around: 0 }];
  let n = 4, fig = null;

  const head = h("div", { class: "ctrl" });
  const rows = h("div", { class: "lab-rows" });
  knobs.append(head, rows);
  const add = h("button", { type: "button", class: "btn small ghost", text: "Add a function", onclick: () => { take(); if (fns.length < 5) { fns.push({ name: NAMES[fns.length], L: 1, around: 0 }); redraw(true); } } });
  const rem = h("button", { type: "button", class: "btn small ghost", text: "Remove the last", onclick: () => { take(); if (fns.length > 1) { fns.pop(); fns[fns.length - 1].around = Math.min(fns[fns.length - 1].around, fns[fns.length - 1].L); redraw(true); } } });
  const nR = range("n, the size every loop runs over", { min: 2, max: 10, value: n, oninput: (v) => { take(); n = v; fig?.setN(n); say(); } });
  head.append(add, rem, nR.el);

  // the rows of controls are built when the chain's length changes, and only updated otherwise, so focus stays put
  let boxes = [];
  function controls() {
    boxes = [];
    rows.replaceChildren(...fns.map((f, i) => {
      const lr = range(`<code>${f.name}</code> loops`, { min: 0, max: 3, value: f.L, oninput: (v) => { take(); f.L = v; if (f.around > 0 || (cb && cb.checked)) f.around = v; redraw(false); } });
      const row = h("div", { class: "ctrl lab-row" }, lr.el);
      let cb = null;
      if (i < fns.length - 1) {
        cb = h("input", { type: "checkbox" });
        cb.addEventListener("change", () => { take(); f.around = cb.checked ? f.L : 0; redraw(false); });
        row.append(h("label", { class: "lab-cb" }, cb, h("span", { html: `its call to <code>${fns[i + 1].name}</code> sits inside its loops` })));
      }
      boxes.push({ lr, cb });
      return row;
    }));
    sync();
  }
  function sync() {
    fns.forEach((f, i) => {
      const b = boxes[i];
      if (!b) return;
      b.lr.set(f.L);
      if (b.cb) { b.cb.checked = f.around > 0; b.cb.disabled = f.L === 0; }
    });
    add.disabled = fns.length >= 5;
    rem.disabled = fns.length <= 1;
  }
  function say() {
    const w = work(fns), D = w[0].D;
    const deepest = w.reduce((b, x, i) => (x.bodyExp > w[b].bodyExp ? i : b), 0);
    result.innerHTML = `Depth through calls: <b>${D}</b>. If every loop runs over n: <b>${power(D)}</b> ${pill(classOf(D))}${D >= 4 ? ` <small>(k = ${D})</small>` : ""} · with n = ${n}, the deepest body (in <code>${fns[deepest].name}</code>) runs <b>${fmtN(Math.pow(n, D))}</b> times.`;
  }
  function redraw(rebuild) {
    if (rebuild !== false || boxes.length !== fns.length) controls();
    else sync();
    fig = drawChain(svgHost, fns, { n });
    say();
  }
  // the steps it plays by itself: each a chain, built up a step at a time
  const C = (spec) => spec.map(([L, around], i) => ({ name: NAMES[i], L, around: around || 0 }));
  const steps = [
    { chain: C([[1]]), cap: "<b>One function, one loop.</b> <code>f</code> loops over n: its body runs n times. Depth 1, O(n)." },
    { chain: C([[1, 0], [1]]), cap: "<b>A call outside the loop.</b> <code>f</code> calls <code>g</code>, which loops too, but from outside its own loop: <code>g</code> runs once. The depth stays 1 = max(1, 0 + 1)." },
    { chain: C([[1, 1], [1]]), cap: "<b>The same call, inside the loop.</b> Now <code>g</code> runs n times, and its loop n times each: n × n. Depth 2 = max(1, 1 + 1), O(n²). This is <code>common</code> calling <code>contains</code> in the README's example." },
    { chain: C([[1, 1], [1, 1], [2]]), cap: "<b>Down a longer chain.</b> <code>h</code> has two nested loops and is called from inside <code>g</code>'s loop: 1 + 1 + 2 loops deep. Depth 4, O(n⁴). No function here has more than two loops; the calls multiply them." },
    { chain: C([[1, 1], [1, 0], [2]]), cap: "<b>Take one call out of its loop.</b> <code>h</code> now runs n times, not n²: depth 3 = 1 + 0 + 2. Where a call sits counts as much as how many loops there are." },
    { chain: C([[0, 0], [1, 1], [1]]), cap: "<b>No loops of its own.</b> <code>f</code> loops nowhere, but what it calls does: depth 2. This is <code>restock</code> in the README's example; below, the graph says so." },
  ].map((sp) => ({ dwell: 5600, cap: sp.cap, at() { fns = sp.chain.map((f) => ({ ...f })); redraw(true); } }));
  const pl = player(host, { steps, frame: (t) => fig?.frame(t) });
  host.insertBefore(knobs, host.querySelector(".scene-bar"));
  function take() {
    if (!pl.held) pl.hold("<b>Your chain.</b> The steps have stopped and the controls are yours: the depth is worked out as you change it. ↺ plays the steps again.");
  }
  onLayout(svgHost, () => { fig = drawChain(svgHost, fns, { n }); });
  redraw(true);
}

// ---- the real ones ----
function realModel(chain) {
  return chain.map((f, i) => {
    const labels = [];
    for (let d = 1; d <= f.nesting; d++) {
      const at = f.loopList.filter((l) => l.depth === d);
      const first = at[0];
      labels.push(first ? `${first.expr ?? "loop"}${at.length > 1 ? `  (+${at.length - 1})` : ""}` : "loop");
    }
    return { name: f.name, sub: `${f.file}:${f.line}`, L: f.nesting, around: f.around ?? 0, D: f.depth, ringLabels: labels, src: f, i };
  });
}

function mountReal(host, pick, checkHost) {
  const svgHost = h("div", { class: "lab-svg" });
  const result = h("p", { class: "lab-result", "aria-live": "polite" });
  host.append(svgHost, result);
  const all = [...data.chain.chains.map((c) => ({ build: "complexity", chain: c })), { build: "shop", chain: data.chain.shop }];
  let cur = 0, fig = null;
  const check = liveCheck(checkHost, { build: "complexity", what: "for the chain's numbers" });
  const setPick = chips(pick, all.map((c, i) => [i, `${c.build === "shop" ? "shop: " : ""}${c.chain.map((f) => escH(f.name)).join(" → ")}`, `${c.chain[0].name}: depth ${c.chain[0].depth}`]), (i) => { pl.hold(); show(+i); });

  function show(i) {
    cur = i;
    setPick(i);
    const c = all[i];
    fig = drawChain(svgHost, realModel(c.chain), { real: true, n: 4 });
    const f0 = c.chain[0];
    const tail = f0.upper
      ? `Its estimate states an upper bound of ${pill(f0.upper)}: depth ${f0.depth} with loops that each run once per element, as the rule reads it.`
      : `Its estimate states no upper bound: ${f0.blockers} blocker${f0.blockers === 1 ? " stops" : "s stop"} it (<a href="#no-bound" data-why="${escH(f0.iri)}">see why</a>). The depth is stated all the same.`;
    result.innerHTML = `<code>${escH(f0.name)}</code>: depth through calls <b>${f0.depth}</b> (<code>code:transitiveLoopDepth</code>), with ${f0.nesting === 0 ? "no loops" : `${f0.nesting} loop${f0.nesting === 1 ? "" : "s"} deep`} of its own. ${tail}`;
    verify(c);
    return c;
  }
  const capOf = (c) => {
    const f = c.chain;
    const links = f.slice(0, -1).map((x, i) => `<code>${escH(x.name)}</code> calls <code>${escH(f[i + 1].name)}</code> from inside ${x.around} of its loops`).join("; ");
    return `<b>${c.build === "shop" ? "The README's example, from the shop build." : "From the complexity build."}</b> ${links}. The depths on the boxes are the graph's; the loops around each call are what they imply (depth of the caller − depth of the callee).`;
  };
  async function verify(c) {
    const vals = c.chain.map((f) => `<${f.iri}>`).join(" ");
    const q = `SELECT ?f ?function ?nesting ?depth ?upper (MAX(?calleeDepth) AS ?deepestCallee) WHERE {
  VALUES ?f { ${vals} }
  ?f rdfs:label ?function ; code:maxLoopNesting ?nesting ; code:transitiveLoopDepth ?depth .
  ?e code:estimates ?f .
  OPTIONAL { ?e code:upperClass ?upper }
  OPTIONAL { ?f code:calls ?callee . ?callee code:transitiveLoopDepth ?calleeDepth }
} GROUP BY ?f ?function ?nesting ?depth ?upper`;
    await check.run(q, (a) => {
      const by = new Map(a.rows.map((r) => [r.f.value, r]));
      const parts = [];
      let ok = a.rows.length === c.chain.length;
      for (const f of c.chain) {
        const r = by.get(f.iri);
        if (!r) { ok = false; parts.push(`<code>${escH(f.name)}</code> missing`); continue; }
        const N = +r.nesting.value, D = +r.depth.value, M = r.deepestCallee ? +r.deepestCallee.value : 0;
        const lo = Math.max(N, M), hi = N + M;
        const same = N === f.nesting && D === f.depth && (r.upper ? r.upper.value.endsWith("#" + f.upper) : !f.upper);
        const rule = D >= lo && D <= hi;
        ok = ok && same && rule;
        parts.push(`<code>${escH(f.name)}</code> ${D}, ${lo === hi ? `the rule says ${lo}` : `the rule allows ${lo} to ${hi}`} (own ${N}, deepest callee ${M})${same ? "" : " · differs from the figure"}`);
      }
      return { ok, html: `${ok ? "The graph's numbers are the figure's, and each depth is what the rule allows" : "Not as drawn"}: ${parts.join("; ")}.` };
    }, c.build);
  }
  const steps = all.map((c, i) => ({ dwell: 6500, cap: () => capOf(c), at() { show(i); } }));
  const pl = player(host, { steps, frame: (t) => fig?.frame(t) });
  onLayout(svgHost, () => { fig = drawChain(svgHost, realModel(all[cur].chain), { real: true, n: 4 }); });
  firstSeen(host, () => { if (pl.st.i < 0 && !pl.held) pl.go(0); });
}

const toy = $("chain-toy");
if (toy) mountToy(toy);
const real = $("chain-real");
if (real) mountReal(real, $("chain-pick"), $("chain-check"));
void reducedMotion;
