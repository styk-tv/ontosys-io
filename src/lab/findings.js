// 5. Findings. Each shape ontosys flags, drawn as the work it costs, then shown in the complexity build's own code,
// with the evidence the graph keeps; the browser asks the build for every finding of the kind on show.
import { el, svg, clear, fit } from "../site/svg.js";
import { reducedMotion } from "../site/scene.js";
import { $, h, escH, fmtN, player, liveCheck, chips, narrow, onLayout, firstSeen } from "./kit.js";
import data from "../data/gen/lab.json";

const K = Object.fromEntries(data.findings.map((f) => [f.id, f]));
const SHOWN = ["SameCollectionNestedLoops", "ListMembershipInLoop", "LinearCallInLoopCondition", "SortInLoop", "UnmemoizedMultiRecursion"];
const SAY = {
  SameCollectionNestedLoops: "A loop inside a loop, both over the same collection: every element meets every other, n × n passes for a collection of n. ontosys flags it when the inner and outer bounds share a name that neither loop steps.",
  LinearCallInLoopCondition: "A call that walks a whole collection, written in a loop's condition: the condition runs before every pass, so the walk runs on every pass too. n passes of an n-step walk is n². ontosys flags it when the cost catalog says the call grows with its input.",
  SortInLoop: "A sort inside a loop sorts again on every pass: n log n each time, so n passes cost n² log n.",
  ListMembershipInLoop: "Asking whether a value is in a list looks through the list one element at a time. Inside a loop over n items that is up to n × n comparisons; a set answers each question in one look-up. ontosys flags it when the name is bound to a list in the function (in JavaScript, any <code>includes</code> or <code>indexOf</code> on a value).",
  UnmemoizedMultiRecursion: "A function that calls itself two or more times on smaller inputs (n − 1, n − 2) with no cache recomputes the same calls again and again: the calls grow exponentially with n. ontosys flags it when every self-call decrements and nothing memoises.",
};

// ---- the figures: each draws into its box and is set to a time u (seconds into its cycle) ----
function nested(g, b, inst) {
  const n = 8, c = Math.min((b.w - 150) / n, (b.h - 70) / n), gx = b.x + 110, gy = b.y + 44;
  const o = inst?.loops?.outer?.expr, i = inst?.loops?.inner?.expr;
  el("text", { x: gx, y: b.y + 14, class: "t m", text: fit(`outer: for a in xs${o ? `   (real: ${o})` : ""}`, Math.floor(b.w / 6.6)) }, g);
  el("text", { x: gx, y: b.y + 30, class: "t m", text: fit(`inner: for b in xs${i ? `   (real: ${i})` : ""}`, Math.floor(b.w / 6.6)) }, g);
  const cells = [];
  for (let r = 0; r < n; r++) {
    el("text", { x: gx - 8, y: gy + r * c + c / 2 + 4, class: "t s e2", text: `a = x${r}` }, g);
    for (let k = 0; k < n; k++) cells.push(el("rect", { x: gx + k * c + 1, y: gy + r * c + 1, width: c - 2, height: c - 2, rx: 3, class: "fd-cell" }, g));
  }
  const cnt = el("text", { x: gx + n * c + 16, y: gy + 14, class: "t m b fd-count", text: "" }, g);
  el("text", { x: gx + n * c + 16, y: gy + 32, class: "t s", text: `n = ${n}: n² = ${n * n}` }, g);
  el("text", { x: gx + n * c + 16, y: gy + 48, class: "t s", text: "n = 1,000: 1,000,000" }, g);
  return { cycle: 6.4, set(u) { const k = Math.min(n * n, Math.floor(u * 13)); cells.forEach((e, j) => { e.classList.toggle("on", j < k); e.classList.toggle("now", j === k - 1); }); cnt.textContent = `pairs met: ${k}`; } };
}
function condition(g, b, inst) {
  const n = 12, passes = 6, c = Math.min((b.w - 60) / n, 34), gx = b.x + 20, gy = b.y + 70;
  el("text", { x: gx, y: b.y + 14, class: "t m", text: fit(`while cond(xs):   ${inst ? `(real: ${inst.evidence})` : ""}`, Math.floor(b.w / 6.6)) }, g);
  el("text", { x: gx, y: gy - 10, class: "t s", text: "xs: what the call in the condition walks" }, g);
  const cells = Array.from({ length: n }, (_, k) => el("rect", { x: gx + k * c + 1, y: gy, width: c - 2, height: c - 2, rx: 3, class: "fd-cell" }, g));
  const scan = el("rect", { x: gx, y: gy - 3, width: c, height: c + 4, rx: 4, class: "fd-scan" }, g);
  const ticks = Array.from({ length: passes }, (_, k) => el("circle", { cx: gx + 8 + k * 22, cy: gy + c + 34, r: 7, class: "fd-tick" }, g));
  el("text", { x: gx + passes * 22 + 10, y: gy + c + 38, class: "t s", text: "passes of the loop body" }, g);
  const cnt = el("text", { x: gx, y: gy + c + 70, class: "t m b fd-count", text: "" }, g);
  const per = 1.1;
  return { cycle: passes * per + 1, set(u) {
    const p = Math.min(passes, Math.floor(u / per)), f = (u % per) / (per * 0.75);
    const inScan = p < passes && f < 1;
    const k = Math.floor(Math.min(0.999, f) * n);
    scan.setAttribute("x", gx + k * c);
    scan.classList.toggle("gone", !inScan);
    cells.forEach((e, j) => e.classList.toggle("on", inScan && j <= k));
    ticks.forEach((e, j) => e.classList.toggle("on", j < p || (j === p && !inScan)));
    const read = p * n + (inScan ? k + 1 : p < passes ? n : 0);
    cnt.textContent = `cells the condition read: ${Math.min(read, passes * n)} (${p} pass${p === 1 ? "" : "es"} × n = ${n})`;
  } };
}
function sorting(g, b, inst) {
  const start = [5, 2, 8, 1, 6, 3], adds = [7, 4, 9, 2, 6];
  const vals = [...start, ...adds], N = vals.length, bw = Math.min((b.w - 40) / N, 34), gx = b.x + 20, base = b.y + b.h - 60, unit = (b.h - 110) / 10;
  el("text", { x: gx, y: b.y + 14, class: "t m", text: fit(`for item in items: xs.append(item); xs.sort()   ${inst ? `(real: ${inst.evidence})` : ""}`, Math.floor(b.w / 6.6)) }, g);
  const bars = vals.map((v) => el("rect", { width: bw - 4, height: v * unit, rx: 3, y: base - v * unit, class: "fd-bar" }, g));
  // each pass: the list as it was, with the new item at its end, and then sorted
  const bySort = (ids) => ids.slice().sort((x, y) => vals[x] - vals[y] || x - y);
  const passes = [];
  let list = start.map((_, i) => i);
  adds.forEach((_, k) => { const before = [...list, start.length + k]; const after = bySort(before); passes.push({ before, after }); list = after; });
  const cnt = el("text", { x: gx, y: base + 24, class: "t m b fd-count", text: "" }, g);
  el("text", { x: gx, y: base + 40, class: "t s", text: "each sort is about n log n; one sort per pass of the loop" }, g);
  const per = 1.4;
  return { cycle: adds.length * per + 0.6, set(u) {
    const p = Math.min(adds.length - 1, Math.floor(u / per)), f = Math.max(0, Math.min(1, (u - p * per - 0.35) / (per * 0.55)));
    const { before, after } = passes[p];
    const e = f * f * (3 - 2 * f);
    bars.forEach((r, id) => {
      const i0 = before.indexOf(id);
      if (i0 < 0) { r.classList.add("gone"); return; }
      r.classList.remove("gone");
      const i1 = after.indexOf(id);
      r.setAttribute("x", (gx + (i0 + (i1 - i0) * e) * bw).toFixed(1));
      r.classList.toggle("now", id === before[before.length - 1] && f < 1);
    });
    cnt.textContent = `sorts: ${p + (f >= 1 ? 1 : 0)} · a list of ${before.length}`;
  } };
}
function membership(g, b, inst) {
  const items = [3, 7, 1, 9, 4, 6], seen = [5, 1, 8, 3, 6, 2, 9, 4], c = Math.min((b.w - 60) / seen.length, 36), gx = b.x + 20;
  const ty = b.y + 50, sy = b.y + 50 + c + 46;
  el("text", { x: gx, y: b.y + 14, class: "t m", text: fit(`for x in items: if x in seen: …   ${inst ? `(real: ${inst.evidence})` : ""}`, Math.floor(b.w / 6.6)) }, g);
  el("text", { x: gx, y: ty - 8, class: "t s", text: "items (the loop)" }, g);
  el("text", { x: gx, y: sy - 8, class: "t s", text: "seen, a list: looked through from the start" }, g);
  const it = items.map((v, k) => { const gg = el("g", {}, g); el("rect", { x: gx + k * c + 1, y: ty, width: c - 2, height: c - 2, rx: 3, class: "fd-cell" }, gg); el("text", { x: gx + k * c + c / 2, y: ty + c / 2 + 4, class: "t m c", text: v }, gg); return gg; });
  const se = seen.map((v, k) => { const gg = el("g", {}, g); el("rect", { x: gx + k * c + 1, y: sy, width: c - 2, height: c - 2, rx: 3, class: "fd-cell" }, gg); el("text", { x: gx + k * c + c / 2, y: sy + c / 2 + 4, class: "t m c", text: v }, gg); return gg; });
  const cnt = el("text", { x: gx, y: sy + c + 28, class: "t m b fd-count", text: "" }, g);
  el("text", { x: gx, y: sy + c + 44, class: "t s", text: "a set would answer each in one look-up" }, g);
  const stepT = 0.16;
  const plan = items.map((v) => { const j = seen.indexOf(v); return j < 0 ? seen.length : j + 1; });
  const total = plan.reduce((a, z) => a + z, 0);
  return { cycle: total * stepT + items.length * 0.3 + 1.2, set(u) {
    let t = u, done = 0, cmp = 0, cur = -1, at = -1;
    for (let k = 0; k < items.length; k++) {
      const need = plan[k] * stepT + 0.3;
      if (t >= need) { t -= need; done = k + 1; cmp += plan[k]; continue; }
      cur = k; at = Math.min(plan[k] - 1, Math.floor(t / stepT)); cmp += at + 1; break;
    }
    it.forEach((e, k) => { e.classList.toggle("fd-on", k === cur); e.classList.toggle("fd-done", k < done); });
    se.forEach((e, k) => { e.classList.toggle("fd-on", k === at); e.classList.toggle("fd-hit", cur >= 0 && k === at && seen[k] === items[cur]); });
    cnt.textContent = `comparisons: ${cmp} for ${cur >= 0 ? cur + 1 : done} item${(cur >= 0 ? cur + 1 : done) === 1 ? "" : "s"}`;
  } };
}
function recursion(g, b) {
  const n = 5;
  const nodes = [];
  let leaf = 0;
  const build = (k, depth) => {
    const me = { k, depth, kids: [] };
    nodes.push(me);
    if (k >= 2) me.kids = [build(k - 1, depth + 1), build(k - 2, depth + 1)];
    if (!me.kids.length) me.x = leaf++;
    else me.x = (me.kids[0].x + me.kids[1].x) / 2;
    return me;
  };
  const root = build(n, 0);
  const levels = Math.max(...nodes.map((x) => x.depth)) + 1;
  const X = (x) => b.x + 30 + (x / Math.max(1, leaf - 1)) * (b.w - 60), Y = (d) => b.y + 40 + d * ((b.h - 90) / Math.max(1, levels - 1));
  el("text", { x: b.x + 20, y: b.y + 14, class: "t m", text: "def f(n): return f(n - 1) + f(n - 2)   (no cache)" }, g);
  const order = [];
  const q = [root];
  while (q.length) { const x = q.shift(); order.push(x); q.push(...x.kids); }
  const els = new Map();
  for (const x of order) for (const kid of x.kids) els.set(kid, { e: el("line", { x1: X(x.x), y1: Y(x.depth), x2: X(kid.x), y2: Y(kid.depth), class: "e fd-edge" }, g) });
  for (const x of order) {
    const gg = el("g", { class: `fd-node k${x.k}` }, g);
    el("circle", { cx: X(x.x), cy: Y(x.depth), r: 13, class: "fd-nc" }, gg);
    el("text", { x: X(x.x), y: Y(x.depth) + 4, class: "t m c b", text: `f${x.k}` }, gg);
    els.set(x, { ...(els.get(x) || {}), g: gg });
  }
  const cnt = el("text", { x: b.x + 20, y: b.y + b.h - 26, class: "t m b fd-count", text: "" }, g);
  el("text", { x: b.x + 20, y: b.y + b.h - 10, class: "t s", text: `f(${n}) makes ${order.length} calls; f(30) makes 2,692,537` }, g);
  return { cycle: order.length * 0.28 + 2, set(u) {
    const k = Math.min(order.length, Math.floor(u / 0.28) + 1);
    order.forEach((x, i) => { const r = els.get(x); r.g.classList.toggle("gone", i >= k); r.e?.classList.toggle("gone", i >= k); r.g.classList.toggle("now", i === k - 1); });
    const shown = order.slice(0, k), again = shown.filter((x, i) => shown.findIndex((y) => y.k === x.k) !== i).length;
    cnt.textContent = `calls: ${k} · computed again: ${again}`;
  } };
}
const FIG = { SameCollectionNestedLoops: nested, LinearCallInLoopCondition: condition, SortInLoop: sorting, ListMembershipInLoop: membership, UnmemoizedMultiRecursion: recursion };

function draw(host, id) {
  clear(host);
  const down = narrow(host);
  const W = down ? 360 : 720, H = down ? 330 : 300;
  const s = svg(W, H, `${id}: ${K[id].label}, drawn as the work it costs.`, host);
  const g = el("g", {}, s);
  const inst = K[id].instances.find((x) => x.loops) || K[id].instances[0];
  return FIG[id](g, { x: 10, y: 10, w: W - 20, h: H - 20 }, inst);
}

function mount(host, pick, instHost, checkHost) {
  const svgHost = h("div", { class: "lab-svg" });
  host.append(svgHost);
  let cur = SHOWN[0], fig = null, t0 = 0;
  const reduce = reducedMotion();
  const check = liveCheck(checkHost, { build: "complexity", what: "for every finding of this kind" });
  const setPick = chips(pick, SHOWN.map((id) => [id, `${id} <small>${K[id].count}</small>`, K[id].label]), (id) => { pl.hold(); show(id, true); });
  function show(id, held) {
    cur = id;
    setPick(id);
    fig = draw(svgHost, id);
    t0 = performance.now() / 1000;
    fig.set(reduce || held ? fig.cycle : 0);
    const k = K[id];
    pl.st.setCap(`<b>${escH(k.label[0].toUpperCase() + k.label.slice(1))}</b> (<a href="/ns/code/#${id}"><code>${id}</code></a>). ${SAY[id]}`);
    instHost.innerHTML = k.count
      ? `<p class="note">${k.count} in the complexity build (${k.self} in ontosys as a whole), each with the evidence the graph keeps:</p><ul class="lab-list">${k.instances.slice(0, 8).map((x) => `<li><code>${escH(x.evidence)}</code> <span>in <a href="${escH(x.src)}" rel="noopener"><code>${escH(x.fn)}</code></a>, ${escH(x.file)}:${x.line}${x.loops ? `; outer loop over <code>${escH(x.loops.outer.expr ?? "")}</code> at line ${x.loops.outer.line}, inner over <code>${escH(x.loops.inner.expr ?? "")}</code>` : ""}</span></li>`).join("")}</ul>${k.count > 8 ? `<p class="note">and ${k.count - 8} more: the answer below, asked live, lists them all.</p>` : ""}`
      : `<p class="note">None in the complexity build. ontosys as a whole has ${k.self} (from this site's record of its own build): the figure shows the shape it looks for.</p>`;
    verify(id);
  }
  function verify(id) {
    const q = `SELECT ?function ?line ?evidence WHERE {
  ?x a code:Finding ; code:findingKind code:${id} ; code:inFunction ?f ;
     code:startLine ?line ; code:evidenceText ?evidence .
  ?f rdfs:label ?function
} ORDER BY ?function ?line`;
    check.run(q, (a) => {
      const got = a.rows.map((r) => `${r.function.value} ${r.line.value} ${r.evidence.value}`).sort();
      const want = K[id].instances.map((x) => `${x.iri.replace(/^.*\/fn\//, "").replace(/~.*$/, "")} ${x.line} ${x.evidence}`).sort();
      const same = got.length === want.length && got.every((g, i) => g.split(" ").slice(1).join(" ") === want[i].split(" ").slice(1).join(" ") || g === want[i]);
      const sameSet = JSON.stringify(a.rows.map((r) => `${r.line.value} ${r.evidence.value}`).sort()) === JSON.stringify(K[id].instances.map((x) => `${x.line} ${x.evidence}`).sort());
      return { ok: sameSet, html: a.rows.length ? `${sameSet ? "The same" : "Not the same"} ${a.rows.length} finding${a.rows.length === 1 ? "" : "s"} as listed, evidence for evidence.` : `None, as listed.` };
      void same;
    });
  }
  const steps = SHOWN.map((id) => ({ dwell: 7400, cap: null, at() { show(id, false); } }));
  const pl = player(host, {
    steps,
    still: "first",
    frame(t) {
      if (!fig) return;
      const u = t - t0;
      fig.set(pl.held ? u % (fig.cycle + 1.5) : Math.min(u, fig.cycle));
    },
  });
  onLayout(svgHost, () => { fig = draw(svgHost, cur); fig.set(fig.cycle); });
  firstSeen(host, () => { if (pl.st.i < 0 && !pl.held) pl.go(0); });
}

const host = $("fd-fig");
if (host) mount(host, $("fd-pick"), $("fd-inst"), $("fd-check"));
void fmtN;
