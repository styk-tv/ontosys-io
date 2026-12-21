// 3. Resolving a call. Where the source settles a call, code:calls goes straight to the function; where it does not,
// the call goes to an external symbol that lists its code:candidates, and links to none of them. Plays through real
// ones from the complexity build; the browser asks for each one's candidates and whether the caller links to any.
import { el, svg, clear, fit, arrow } from "../site/svg.js";
import { reducedMotion } from "../site/scene.js";
import { $, h, escH, player, liveCheck, chips, narrow, onLayout, firstSeen } from "./kit.js";
import data from "../data/gen/lab.json";

const EX = data.resolve.examples;

function draw(host, x) {
  clear(host);
  const down = narrow(host);
  const W = down ? 360 : 960;
  const k = x.candidates.length, rs = x.resolved.slice(0, down ? 2 : 4);
  let H, callerBox, symPos, candBoxes, resBoxes;
  if (!down) {
    const ch = 38, cg = 10, listH = k * ch + (k - 1) * cg;
    H = Math.max(330, 150 + listH + 30);
    const symY = 150 + listH / 2;
    callerBox = { x: 24, y: symY - 46, w: 260, h: 92 };
    symPos = { x: 470, y: symY };
    candBoxes = x.candidates.map((c, i) => ({ x: 650, y: 150 + i * (ch + cg), w: 290, h: ch, c }));
    resBoxes = rs.map((c, i) => ({ x: 300 + i * 162, y: 34, w: 150, h: 36, c }));
  } else {
    const ch = 36, cg = 8;
    callerBox = { x: 20, y: 30, w: 320, h: 84 };
    resBoxes = rs.map((c, i) => ({ x: 60 + i * 146, y: 150, w: 136, h: 34, c }));
    symPos = { x: 200, y: 236 };
    candBoxes = x.candidates.map((c, i) => ({ x: 60, y: 296 + i * (ch + cg), w: 280, h: ch, c }));
    H = 296 + k * (ch + cg) + 20;
  }
  const s = svg(W, H, `${x.caller.name} calls ${x.symbol.name}: the source does not settle which function runs, so the graph lists ${k} candidate${k === 1 ? "" : "s"} and links to none.`, host);
  const mk = arrow(s, "rs-arr", "e");
  const gE = el("g", {}, s), gN = el("g", {}, s), gP = el("g", {}, s);
  // the caller, with the call site
  const cb = callerBox;
  el("rect", { x: cb.x, y: cb.y, width: cb.w, height: cb.h, rx: 10, class: "n fn" }, gN);
  el("text", { x: cb.x + 12, y: cb.y + 22, class: "t m b", text: fit(x.caller.name, Math.floor((cb.w - 20) / 7.2)) }, gN);
  el("text", { x: cb.x + 12, y: cb.y + 38, class: "t s", text: `${x.caller.file}:${x.caller.line}` }, gN);
  const pillY = cb.y + cb.h - 24;
  el("rect", { x: cb.x + 10, y: pillY, width: cb.w - 20, height: 18, rx: 9, class: "rs-site" }, gN);
  el("text", { x: cb.x + cb.w / 2, y: pillY + 13, class: "t m c rs-sitet", text: fit(`${x.ambiguous ? `line ${x.ambiguous.line}: ` : ""}${x.symbol.name}(…)`, Math.floor((cb.w - 30) / 6.2)) }, gN);
  // calls the source settles: straight to the function
  const resolved = resBoxes.map((b) => {
    const d = down
      ? `M${b.x + b.w / 2},${cb.y + cb.h} L${b.x + b.w / 2},${b.y - 3}`
      : `M${cb.x + cb.w * 0.7},${cb.y} C${cb.x + cb.w * 0.7},${b.y + b.h / 2} ${b.x - 40},${b.y + b.h / 2} ${b.x - 3},${b.y + b.h / 2}`;
    const p = el("path", { d, class: "e strong rs-res", "marker-end": mk }, gE);
    const g = el("g", { class: "rs-rbox" }, gN);
    el("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 8, class: "n fn" }, g);
    el("text", { x: b.x + 9, y: b.y + 15, class: "t m b", text: fit(b.c.name, Math.floor((b.w - 16) / 6.8)) }, g);
    el("text", { x: b.x + 9, y: b.y + 28, class: "t s", text: fit(b.c.file, Math.floor((b.w - 16) / 5.3)) }, g);
    return { p, g, len: p.getTotalLength() };
  });
  if (resBoxes.length) {
    const lb = resBoxes[resBoxes.length - 1];
    el("text", { x: resBoxes[0].x, y: down ? 140 : 24, class: "t s rs-lab", text: down ? `settled: code:calls straight to it (${x.resolvedCount})` : `settled by the source: code:calls straight to the function (${x.resolvedCount} of its calls)` }, gN);
    void lb;
  }
  // the call that is not settled: to the external symbol
  const sp = symPos;
  const callD = down ? `M${cb.x + 16},${cb.y + cb.h} C${cb.x + 16},${sp.y - 20} ${sp.x - 110},${sp.y} ${sp.x - 80},${sp.y}` : `M${cb.x + cb.w},${pillY + 9} C${cb.x + cb.w + 80},${pillY + 9} ${sp.x - 130},${sp.y} ${sp.x - 80},${sp.y}`;
  const call = el("path", { d: callD, class: "e strong rs-call", "marker-end": mk }, gE);
  const sym = el("g", { class: "rs-sym" }, gN);
  el("rect", { x: sp.x - 76, y: sp.y - 20, width: 152, height: 40, rx: 20, class: "n ext" }, sym);
  el("text", { x: sp.x, y: sp.y - 3, class: "t m b c", text: fit(x.symbol.name, 20) }, sym);
  el("text", { x: sp.x, y: sp.y + 12, class: "t s c", text: "code:ExternalSymbol" }, sym);
  // its candidates: possible, not asserted
  const cands = candBoxes.map((b) => {
    const d = down ? `M${sp.x - 60},${sp.y + 17} C${sp.x - 100},${sp.y + 30} 40,${sp.y + 22} 36,${sp.y + 42} L36,${b.y + b.h / 2 - 8} Q36,${b.y + b.h / 2} 44,${b.y + b.h / 2} L${b.x - 2},${b.y + b.h / 2}` : `M${sp.x + 76},${sp.y} C${sp.x + 130},${sp.y} ${b.x - 90},${b.y + b.h / 2} ${b.x - 2},${b.y + b.h / 2}`;
    const p = el("path", { d, class: "e dash rs-cand" }, gE);
    const g = el("g", { class: "rs-cbox" }, gN);
    el("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 8, class: "n rs-cr" }, g);
    el("text", { x: b.x + 10, y: b.y + 16, class: "t m b", text: fit(b.c.name, Math.floor((b.w - 40) / 7)) }, g);
    el("text", { x: b.x + 10, y: b.y + 30, class: "t s", text: fit(b.c.file, Math.floor((b.w - 40) / 5.3)) }, g);
    el("text", { x: b.x + b.w - 14, y: b.y + b.h / 2 + 5, class: "t b c rs-q", text: "?" }, g);
    return { p, g, len: p.getTotalLength() };
  });
  el("text", { x: down ? 60 : 650, y: down ? 287 : 140, class: "t s rs-lab", text: `code:candidates: possible, not asserted (${k})` }, gN);
  // the blocker the estimate keeps
  const bl = el("g", { class: "rs-block" }, gN);
  const bx = down ? 20 : 24, by = down ? H - 6 : cb.y + cb.h + 16;
  if (x.ambiguous && !down) {
    el("rect", { x: bx, y: by, width: 260, height: 40, rx: 8, class: "rs-blockr" }, bl);
    el("text", { x: bx + 10, y: by + 16, class: "t b rs-blockt", text: `AmbiguousCall · line ${x.ambiguous.line}` }, bl);
    el("text", { x: bx + 10, y: by + 31, class: "t m", text: fit(x.ambiguous.text, 36) }, bl);
  }
  const pulses = [...resolved, { p: call, len: call.getTotalLength() }, ...cands].map(() => el("circle", { r: 4.5, class: "rs-pulse" }, gP));
  const callLen = call.getTotalLength();
  return {
    // u: seconds since the step began
    set(u) {
      const a = Math.min(1, u / 1.3);
      resolved.forEach((r, i) => {
        const q = r.p.getPointAtLength(a * r.len);
        pulses[i].setAttribute("cx", q.x.toFixed(1)); pulses[i].setAttribute("cy", q.y.toFixed(1));
        pulses[i].classList.toggle("gone", a >= 1);
        r.g.classList.toggle("on", a >= 1);
      });
      const b = Math.max(0, Math.min(1, (u - 1.3) / 1.2));
      const cp = pulses[resolved.length];
      const q = call.getPointAtLength(b * callLen);
      cp.setAttribute("cx", q.x.toFixed(1)); cp.setAttribute("cy", q.y.toFixed(1));
      cp.classList.toggle("gone", b <= 0 || b >= 1);
      sym.classList.toggle("on", b >= 1);
      const c = Math.max(0, Math.min(1, (u - 2.6) / 1.4));
      cands.forEach((r, i) => {
        const pe = pulses[resolved.length + 1 + i];
        const qq = r.p.getPointAtLength(c * r.len);
        pe.setAttribute("cx", qq.x.toFixed(1)); pe.setAttribute("cy", qq.y.toFixed(1));
        pe.classList.toggle("gone", c <= 0 || c >= 1);
        pe.classList.add("faint");
        r.g.classList.toggle("on", c >= 1);
        r.p.classList.toggle("on", c > 0);
      });
      bl.classList.toggle("on", u >= 4.3);
      return u >= 4.3 ? 3 : c >= 1 ? 2 : b >= 1 ? 1 : 0;
    },
  };
}

function mount(host, pick, checkHost) {
  const svgHost = h("div", { class: "lab-svg" });
  const result = h("p", { class: "lab-result", "aria-live": "polite" });
  host.append(svgHost, result);
  let cur = 0, fig = null, t0 = 0, phase = -1;
  const reduce = reducedMotion();
  const check = liveCheck(checkHost, { build: "complexity", what: "for the candidates" });
  const setPick = chips(pick, EX.map((x, i) => [i, `${escH(x.symbol.name)} <small>${x.candidates.length}</small>`, `${x.caller.name} calls ${x.symbol.name}`]), (i) => { pl.hold(); show(+i, true); });
  const caps = (x) => [
    `<b><code>${escH(x.caller.name)}</code> calls ${x.resolvedCount} repository function${x.resolvedCount === 1 ? "" : "s"} the source settles</b>: each is a <code>code:calls</code> edge straight to it.`,
    `<b>One call it does not settle:</b> <code>${escH(x.symbol.name)}</code>, ${x.symbol.name.startsWith("*.") ? "a method on a value whose type the source does not write" : "a name the source does not tie to one function"}. Its edge goes to a <code>code:ExternalSymbol</code>.`,
    `<b>${x.candidates.length === 1 ? "One repository function answers" : `${x.candidates.length} repository functions answer`} to that name</b>, ${x.candidates.length === 1 ? "and it is still not linked" : "in " + [...new Set(x.candidates.map((c) => c.file))].join(", ")}: listed as <code>code:candidates</code>, “possible, not asserted: nothing links a caller to a candidate”.`,
    x.ambiguous ? `<b>So the estimate stops there.</b> Line ${x.ambiguous.line}, <code>AmbiguousCall</code>: “${escH(data.resolve.ambiguous)}” The blocker reads <code>${escH(x.ambiguous.text)}</code>, and <code>${escH(x.caller.name)}</code> states no upper bound.` : `<b>Nothing is guessed.</b>`,
  ];
  function show(i, held) {
    cur = i;
    setPick(i);
    const x = EX[i];
    fig = draw(svgHost, x);
    t0 = performance.now() / 1000;
    phase = -1;
    const files = [...new Set(x.candidates.map((c) => c.file))];
    result.innerHTML = `<code>${escH(x.symbol.name)}</code> is called by ${x.symbol.callers} function${x.symbol.callers === 1 ? "" : "s"} in the build; it lists ${x.candidates.length} candidate${x.candidates.length === 1 ? "" : "s"}${files.length > 1 ? `, one in each of ${files.length} files` : ""}. ${x.candidates.length === 1 ? "Even one candidate is not a link: the source does not say the value is of the type that defines it." : "The source does not say which of them runs."}`;
    if (reduce || held) { fig.set(9); pl.st.setCap(caps(x).join(" ")); }
    else fig.set(0);
    verify(x);
  }
  function verify(x) {
    const q = `SELECT ?candidate ?file ?linked WHERE {
  <${x.caller.iri}> code:calls <${x.symbol.iri}> .
  <${x.symbol.iri}> code:candidates ?candidate .
  ?candidate code:inFile/rdfs:label ?file .
  OPTIONAL { <${x.caller.iri}> code:calls ?candidate . BIND("linked" AS ?linked) }
}`;
    check.run(q, (a) => {
      const got = a.rows.map((r) => r.candidate.value).sort();
      const want = x.candidates.map((c) => c.iri).sort();
      const same = JSON.stringify(got) === JSON.stringify(want);
      const linked = a.rows.filter((r) => r.linked).length;
      return { ok: same && !linked, html: same ? `The ${want.length} candidate${want.length === 1 ? "" : "s"} drawn, and <code>${escH(x.caller.name)}</code> links to ${linked ? linked : "none"} of them.` : "The candidates differ from the figure." };
    });
  }
  const steps = EX.map((x, i) => ({ dwell: 7600, cap: null, at() { show(i, false); } }));
  const pl = player(host, {
    steps,
    frame(t) {
      if (!fig || pl.held) return;
      const p = fig.set(t - t0);
      if (p !== phase) { phase = p; pl.st.setCap(caps(EX[cur]).slice(0, p + 1).pop()); }
    },
  });
  onLayout(svgHost, () => { fig = draw(svgHost, EX[cur]); fig.set(pl.held || reduce ? 9 : performance.now() / 1000 - t0); });
  firstSeen(host, () => { if (pl.st.i < 0 && !pl.held) pl.go(0); });
}

const host = $("rs-fig");
if (host) mount(host, $("rs-pick"), $("rs-check"));
