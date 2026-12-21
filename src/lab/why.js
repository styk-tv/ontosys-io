// 2. Why no bound. A real function's body, read top to bottom as the estimate reads it; at each blocker the reading
// stops, and the reason is said in the words of ontosys's vocabulary. Plays through an example of every reason the
// complexity build holds; the browser asks the build for the function's blockers and checks them line by line.
import { el, svg, clear, fit } from "../site/svg.js";
import { reducedMotion } from "../site/scene.js";
import { $, h, escH, pill, player, liveCheck, chips, narrow, onLayout, firstSeen } from "./kit.js";
import data from "../data/gen/lab.json";

const R = Object.fromEntries(data.reasons.map((r) => [r.id, r]));
const KIND = { DataDependentLoop: "loop", UnboundedLoop: "loop", UnstructuredFlow: "flow", Unparsed: "flow" };
const kindOf = (r) => KIND[r] || "call";

function draw(host, ex) {
  clear(host);
  const down = narrow(host);
  const W = down ? 360 : 960;
  const n = ex.blockers.length;
  const callees = !down && ex.blockers.some((b) => b.callee);
  const cardH = down ? 50 : 44, cardGap = 10;
  const stripTop = 58, listH = n * cardH + (n - 1) * cardGap;
  const stripH = Math.max(listH, Math.min(380, Math.max(220, (ex.end - ex.line + 1) * 5)));
  const H = stripTop + stripH + 30;
  const s = svg(W, H, `${ex.name}: ${n} blockers keep its upper bound unknown, at lines ${ex.blockers.map((b) => b.line).join(", ")}.`, host);
  const sx = down ? 18 : 40, sw = down ? 16 : 26;
  el("text", { x: sx - (down ? 4 : 0), y: 22, class: "t m b", text: fit(ex.name, down ? 40 : 60) }, s);
  el("text", { x: sx - (down ? 4 : 0), y: 38, class: "t s", text: `${ex.file}, lines ${ex.line}–${ex.end}` }, s);
  // the body, as a strip of its lines
  el("rect", { x: sx, y: stripTop, width: sw, height: stripH, rx: 5, class: "why-strip" }, s);
  const yOf = (line) => stripTop + ((line - ex.line) / Math.max(1, ex.end - ex.line)) * stripH;
  const span = ex.end - ex.line, step = span > 80 ? 20 : span > 30 ? 10 : 5;
  for (let l = Math.ceil(ex.line / step) * step; l <= ex.end; l += step) {
    el("line", { x1: sx + sw, x2: sx + sw + 4, y1: yOf(l), y2: yOf(l), class: "ax" }, s);
    if (!down) el("text", { x: sx - 6, y: yOf(l) + 3.5, class: "t s e2", text: l }, s);
  }
  if (down) {
    el("text", { x: sx + sw / 2, y: stripTop - 5, class: "t s c", text: ex.line }, s);
    el("text", { x: sx + sw / 2, y: stripTop + stripH + 13, class: "t s c", text: ex.end }, s);
  }
  // the cards, one per blocker, each tied to its line
  const cx = down ? sx + sw + 22 : 140, cw = down ? W - cx - 8 : callees ? 470 : 780;
  const top = stripTop + (stripH - listH) / 2;
  const marks = ex.blockers.map((b, i) => {
    const y = yOf(b.line);
    const cy = top + i * (cardH + cardGap);
    const g = el("g", { class: `why-b k-${kindOf(b.reason)}` }, s);
    const m = el("rect", { x: sx - 3, y: y - 2, width: sw + 6, height: 4, rx: 2, class: "why-mark" }, g);
    const link = el("path", { d: `M${sx + sw + 3},${y} C${sx + sw + 30},${y} ${cx - 30},${cy + cardH / 2} ${cx},${cy + cardH / 2}`, class: "why-link" }, g);
    const card = el("g", { class: "why-card" }, g);
    el("rect", { x: cx, y: cy, width: cw, height: cardH, rx: 8, class: "why-cardr" }, card);
    el("rect", { x: cx, y: cy, width: 4, height: cardH, rx: 2, class: "why-tag" }, card);
    el("text", { x: cx + 12, y: cy + 17, class: "t b why-reason", text: `${b.reason}` }, card);
    el("text", { x: cx + cw - 10, y: cy + 17, class: "t s e2", text: `line ${b.line}` }, card);
    el("text", { x: cx + 12, y: cy + 34, class: "t m", text: fit(b.text || "", Math.floor((cw - 24) / 6.6)) }, card);
    if (down && b.callee) el("text", { x: cx + 12, y: cy + 46, class: "t s", text: fit(`its own: ${b.callee.reasons.map(([r, k]) => `${r} ${k}`).join(", ")}`, Math.floor((cw - 24) / 5.4)) }, card);
    let callee = null;
    if (callees && b.callee) {
      const bx = cx + cw + 36, bw = W - bx - 12;
      callee = el("g", { class: "why-callee" }, g);
      el("path", { d: `M${cx + cw},${cy + cardH / 2} H${bx}`, class: "e dash" }, callee);
      el("rect", { x: bx, y: cy, width: bw, height: cardH, rx: 8, class: "n ext" }, callee);
      el("text", { x: bx + 10, y: cy + 17, class: "t m b", text: fit(b.callee.name, Math.floor((bw - 20) / 7)) }, callee);
      el("text", { x: bx + 10, y: cy + 34, class: "t s", text: fit(`its own: ${b.callee.reasons.map(([r, k]) => `${r} ${k}`).join(", ")}`, Math.floor((bw - 20) / 5.3)) }, callee);
    }
    return { b, y, g, m, link, card, callee, at: (b.line - ex.line) / Math.max(1, span) };
  });
  const scan = el("g", { class: "why-scan" }, s);
  el("line", { x1: sx - 8, x2: sx + sw + 8, y1: 0, y2: 0, class: "why-scanl" }, scan);
  return {
    marks,
    // u in [0, 1]: how far down the body the reading is
    set(u) {
      scan.setAttribute("transform", `translate(0 ${(stripTop + Math.min(1, u) * stripH).toFixed(1)})`);
      scan.classList.toggle("done", u >= 1);
      let last = null;
      for (const m of marks) { const on = u >= m.at; m.g.classList.toggle("on", on); if (on) last = m; }
      return last;
    },
  };
}

const capFor = (ex, m) => {
  if (!m) return `<b>${escH(ex.name)}</b>: the estimate reads the body from line ${ex.line}…`;
  const r = R[m.b.reason];
  return `<b>Line ${m.b.line}: ${escH(r.label)}</b> (<a href="/ns/code/#${m.b.reason}"><code>${m.b.reason}</code></a>), on <code>${escH(m.b.text || "")}</code>. In ontosys's words: “${escH(r.comment)}”${m.b.callee ? ` <code>${escH(m.b.callee.name)}</code>'s own blockers: ${m.b.callee.reasons.map(([k, c]) => `${k} ${c}`).join(", ")}.` : ""}`;
};
const endCap = (ex) => `<b>No upper bound for <code>${escH(ex.name)}</code>.</b> ${ex.blockers.length} construct${ex.blockers.length === 1 ? "" : "s"} stop it, each kept as a <code>code:Blocker</code>. What runs on every path still has a class: the lower bound is ${pill(ex.lower)}.`;

function mount(host, reasonsHost, select, checkHost) {
  const svgHost = h("div", { class: "lab-svg" });
  const result = h("p", { class: "lab-result", "aria-live": "polite" });
  host.append(svgHost, result);
  const ex = data.why;
  let cur = 0, fig = null, t0 = 0, dur = 6, lastMark = undefined;
  const reduce = reducedMotion();
  const check = liveCheck(checkHost, { build: "complexity", what: "for this function's blockers" });

  // the function list, grouped by the reason each was chosen for
  const groups = new Map();
  ex.forEach((e, i) => { const k = e.for || "chains"; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); });
  select.replaceChildren(...[...groups].map(([k, is]) => h("optgroup", { label: k === "chains" ? "From the chains in place 1" : `${k}: ${R[k].label}` }, is.map((i) => h("option", { value: i, text: `${ex[i].name} (${ex[i].blockers.length} blockers)` })))));
  select.addEventListener("change", () => { pl.hold(); show(+select.value, true); });
  const present = data.reasons.filter((r) => r.count);
  const setReason = chips(reasonsHost, present.map((r) => [r.id, `${escH(r.id)} <small>${r.count.toLocaleString("en-GB")}</small>`, r.comment]), (id) => {
    pl.hold();
    const i = ex.findIndex((e) => e.for === id);
    if (i >= 0) show(i, true);
  });

  function show(i, held) {
    cur = i;
    const e = ex[i];
    select.value = String(i);
    setReason(e.for || "");
    fig = draw(svgHost, e);
    dur = 1.2 + e.blockers.length * 1.1;
    t0 = performance.now() / 1000;
    lastMark = undefined;
    const reasons = [...new Set(e.blockers.map((b) => b.reason))];
    result.innerHTML = `<code>${escH(e.name)}</code> <small>(${escH(e.file)}:${e.line})</small>: upper bound ${pill(null)}, lower bound ${pill(e.lower)}. ${e.blockers.length} blockers, of ${reasons.length} reason${reasons.length === 1 ? "" : "s"}: ${reasons.map((r) => `<a href="/ns/code/#${r}"><code>${r}</code></a>`).join(", ")}. <a href="${escH(e.src)}" rel="noopener">Read the source at the tag</a>.`;
    if (reduce || held) { const m = fig.set(1); pl.st.setCap(held ? capFor(e, m) + "<br>" + endCap(e) : endCap(e)); }
    else fig.set(0);
    verify(e);
  }
  function verify(e) {
    const q = `SELECT ?line ?reason ?text ?callee ?upper WHERE {
  ?e code:estimates <${e.iri}> ; code:hasBlocker ?b .
  ?b code:reason ?reason ; code:startLine ?line .
  OPTIONAL { ?b code:blockerText ?text }
  OPTIONAL { ?b code:blockedCallee ?c . ?c rdfs:label ?callee }
  OPTIONAL { ?e code:upperClass ?upper }
} ORDER BY ?line ?reason`;
    check.run(q, (a) => {
      const got = a.rows.map((r) => `${r.line.value} ${r.reason.value.replace(/^.*#/, "")} ${r.text ? r.text.value : ""}`).sort();
      const want = e.blockers.map((b) => `${b.line} ${b.reason} ${b.text || ""}`).sort();
      const same = JSON.stringify(got) === JSON.stringify(want);
      const upper = a.rows.some((r) => r.upper);
      return { ok: same && !upper, html: same && !upper ? `The same ${want.length} blockers the figure stops at, line for line, and no <code>code:upperClass</code> on the estimate.` : `The answer differs from the figure${upper ? ": an upper class is stated" : ""}.` };
    });
  }
  // one step per reason the build holds; the reading runs down the body as the step plays
  const firstOf = present.map((r) => ex.findIndex((e) => e.for === r.id)).filter((i) => i >= 0);
  const steps = firstOf.map((i) => ({ dwell: (2.6 + ex[i].blockers.length * 1.1) * 1000, cap: null, at() { show(i, false); } }));
  const pl = player(host, {
    steps,
    frame(t) {
      if (!fig || pl.held) return;
      const u = (t - t0) / dur;
      const m = fig.set(u);
      if (u >= 1 && lastMark !== "end") { lastMark = "end"; pl.st.setCap(endCap(ex[cur])); }
      else if (u < 1 && m !== lastMark) { lastMark = m; pl.st.setCap(capFor(ex[cur], m)); }
    },
  });
  onLayout(svgHost, () => { fig = draw(svgHost, ex[cur]); fig.set(pl.held || reduce ? 1 : (performance.now() / 1000 - t0) / dur); });
  firstSeen(host, () => { if (pl.st.i < 0 && !pl.held) pl.go(0); });
  // "why" links elsewhere on the page land here, on that function
  document.addEventListener("click", (ev) => {
    const a = ev.target.closest?.("a[data-why]");
    if (!a) return;
    const i = ex.findIndex((e) => e.iri === a.dataset.why);
    if (i < 0) return;
    pl.hold();
    show(i, true);
  });
  void clear;
}

const host = $("why-fig");
if (host) mount(host, $("why-reasons"), $("why-fn"), $("why-check"));
