// "Watch it read three functions": orders.py read into a graph a step at a time. Each step's answer was asked at build
// time (tools/pages/home.mjs); as the figure plays, the Worker asks the same build the same question and the pane says
// whether the answer is the same, byte for byte.
import { el, svg, clear, arrow } from "../site/svg.js";
import { scene, reducedMotion } from "../site/scene.js";
import { os, show } from "../os/client.js";
import { renderAnswer } from "../os/answer.js";
import data from "../data/gen/home.json";

const host = document.getElementById("read-scene");
if (host) mount(host);

function highlightPython(line) {
  const e = line.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  if (/^\s*("""|''')/.test(line)) return `<span class="str">${e}</span>`;
  return e
    .replace(/#.*$/, (m) => `<span class="cm">${m}</span>`)
    .replace(/\b(def)(\s+)(\w+)/, '<span class="kw">$1</span>$2<span class="fnn">$3</span>')
    .replace(/\b(for|in|if|return|True|False|None|not|and|or)\b/g, '<span class="kw">$1</span>');
}

function mount(host) {
  const lines = data.source.replace(/\n$/, "").split("\n");
  const pre = document.getElementById("read-src");
  pre.innerHTML = lines.map((l) => `<span class="ln">${highlightPython(l) || " "}</span>`).join("");
  const lineEls = [...pre.children];
  const qEl = document.getElementById("read-q");
  const aEl = document.getElementById("read-a");
  const check = document.getElementById("read-check");

  const W = 520, H = 430;
  const s = svg(W, H, "The graph of orders.py as ontosys builds it, step by step", document.getElementById("read-svg"));
  const mk = arrow(s, "read-arr");
  const layer = { edges: el("g", {}, s), nodes: el("g", {}, s), over: el("g", {}, s) };

  const step = Object.fromEntries(data.steps.map((x) => [x.id, x]));
  const rows = (id) => step[id].answer.rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, t]) => [k, t.type === "iri" ? t.value : t.value])));
  const fns = rows("functions").map((r) => ({ name: r.function, from: +r.from, to: +r.to }));
  const X = [92, 260, 428];
  const pos = Object.fromEntries(fns.map((f, i) => [f.name, { x: X[i] ?? 260, y: 150 }]));
  const loops = rows("loops");
  const calls = rows("calls");
  const depth = Object.fromEntries(rows("depth").map((r) => [r.function, r]));
  const growth = Object.fromEntries(rows("growth").map((r) => [r.function, r]));
  const written = rows("written");
  const callers = rows("callers").map((r) => r.caller);
  const lineOf = (re, from, to) => { for (let i = from; i <= to; i++) if (re.test(lines[i - 1] || "")) return i; return null; };
  const callLine = (c) => { const f = fns.find((x) => x.name === c.caller); const name = c.callee.replace(/^\*\./, ""); return f ? lineOf(new RegExp(`\\b${name}\\(`), f.from, f.to) : null; };

  const hl = (cls, ls) => { for (const l of lineEls) l.classList.remove("hl", "hl2", "hl3"); for (const n of ls) if (n && lineEls[n - 1]) lineEls[n - 1].classList.add(cls); };
  const reset = () => { clear(layer.edges); clear(layer.nodes); clear(layer.over); };
  const node = (x, y, w, h, label, cls, sub) => {
    const g = el("g", { class: "pop" }, layer.nodes);
    el("rect", { x: x - w / 2, y: y - h / 2, width: w, height: h, rx: 8, class: `n ${cls}` }, g);
    el("text", { x, y: y + (sub ? -1 : 4), class: "t m c b", text: label }, g);
    if (sub) el("text", { x, y: y + 12, class: "t s c", text: sub }, g);
    return g;
  };
  const diamond = (x, y, label) => {
    const g = el("g", { class: "pop" }, layer.nodes);
    el("rect", { x: x - 11, y: y - 11, width: 22, height: 22, rx: 3, class: "n lit", transform: `rotate(45 ${x} ${y})` }, g);
    el("text", { x: x + 20, y: y + 4, class: "t s", text: label }, g);
    return g;
  };

  // what each step adds; a step draws everything up to it, so any step can be shown on its own
  const draw = {
    file() {
      node(260, 38, 124, 30, "orders.py", "file");
      hl("hl", []);
    },
    functions() {
      for (const f of fns) {
        const p = pos[f.name];
        el("path", { d: `M260,53 L${p.x},${p.y - 17}`, class: "e faint dash" }, layer.edges);
        node(p.x, p.y, 112, 34, f.name, "fn", `lines ${f.from}–${f.to}`);
      }
      hl("hl", fns.map((f) => f.from));
    },
    loops() {
      for (const l of loops) {
        const p = pos[l.function];
        if (!p) continue;
        el("path", { d: `M${p.x},${p.y + 17} L${p.x},${236}`, class: "e" }, layer.edges);
        diamond(p.x, 248, `loop over ${l.over}`);
      }
      hl("hl", loops.map((l) => +l.line));
    },
    calls() {
      const ext = calls.filter((c) => !pos[c.callee]);
      for (const c of calls) {
        const a = pos[c.caller], b = pos[c.callee];
        if (a && b) el("path", { d: `M${a.x - 56},${a.y} L${b.x + 58},${b.y}`, class: "e strong", "marker-end": mk }, layer.edges);
      }
      ext.forEach((c, i) => {
        const a = pos[c.caller];
        if (!a) return;
        const x = 412, y = 248 + i * 44;
        el("path", { d: `M${a.x + 30},${a.y + 17} Q${a.x + 80},${y - 40} ${x - 46},${y}`, class: "e dash", "marker-end": mk }, layer.edges);
        node(x, y, 92, 28, c.callee, "ext");
      });
      hl("hl2", calls.map(callLine));
    },
    depth(st) {
      for (const [name, d] of Object.entries(depth)) {
        const p = pos[name];
        if (!p || +d.throughCalls < 2) continue;
        const g = el("g", { class: "pop" }, layer.over);
        el("rect", { x: p.x - 44, y: p.y + 24, width: 88, height: 18, rx: 9, class: "n hot" }, g);
        el("text", { x: p.x, y: p.y + 37, class: "t s c hot", text: `loops ${d.throughCalls} deep` }, g);
      }
      // the path the work takes: common's loop, up into common, along the call, down into contains' loop
      const c = pos.common, k = pos.contains;
      if (c && k && !st.fast && !reducedMotion()) {
        const d = `M${c.x},236 L${c.x},${c.y + 17} L${c.x - 56},${c.y} L${k.x + 58},${k.y} L${k.x},${k.y + 17} L${k.x},236`;
        el("path", { d, class: "e flow strong" }, layer.over);
        const dot = el("circle", { r: 6, class: "n hot" }, layer.over);
        el("animateMotion", { dur: "2.4s", repeatCount: "indefinite", path: d }, dot);
      }
      const cf = fns.find((f) => f.name === "common"), kf = fns.find((f) => f.name === "contains");
      hl("hl3", [loops.find((l) => l.function === "common")?.line, cf && callLine({ caller: "common", callee: "contains" }), loops.find((l) => l.function === "contains")?.line, kf?.from].map(Number));
    },
    growth() {
      for (const [name, g] of Object.entries(growth)) {
        const p = pos[name];
        if (!p) continue;
        const up = g.upper.replace(/^.*#/, ""), lo = g.lower.replace(/^.*#/, "");
        const gg = el("g", { class: "pop" }, layer.over);
        el("rect", { x: p.x - 50, y: 86, width: 100, height: 24, rx: 6, class: `gf-${up}` }, gg);
        el("text", { x: p.x, y: 102, class: "t m c b pill-t", text: `${label(lo)} … ${label(up)}` }, gg);
      }
      hl("hl", fns.map((f) => f.from));
    },
    written() {
      const x = 260, y = 382;
      for (const w of written) {
        const p = pos[w.function];
        if (p) el("path", { d: `M${x + (p.x - x) * 0.3},${y - 15} Q${p.x},${y - 60} ${p.x + (p.x === 260 ? 40 : 0)},${p.y + 17}`, class: "e dash" }, layer.edges);
      }
      node(x, y, 190, 30, "§ " + (written[0]?.section || "README"), "lit", null);
      hl("hl2", []);
    },
    callers() {
      for (const name of callers) {
        const p = pos[name];
        if (!p) continue;
        el("rect", { x: p.x - 62, y: p.y - 23, width: 124, height: 46, rx: 12, class: "n hot pulse ring" }, layer.over);
      }
      const k = pos.contains;
      if (k) el("rect", { x: k.x - 62, y: k.y - 23, width: 124, height: 46, rx: 12, class: "n ring" }, layer.over);
      hl("hl3", callers.map((c) => callLine({ caller: c, callee: c === "common" ? "contains" : "common" })));
    },
  };
  const label = (g) => ({ O1: "O(1)", OLogN: "O(log n)", ON: "O(n)", ONLogN: "O(n log n)", ON2: "O(n²)", ON3: "O(n³)", ONK: "O(nᵏ)", OExp: "O(bⁿ)" })[g] || g;

  const checked = new Map();
  async function verify(st) {
    const sp = data.steps[st.i];
    check.className = "check";
    if (checked.has(sp.id)) { const c = checked.get(sp.id); check.textContent = c.text; check.classList.add(c.cls); return; }
    check.textContent = "asking your browser…";
    try {
      const r = await os.ask("shop", sp.sparql);
      const same = JSON.stringify(r.answer) === JSON.stringify(sp.answer);
      const c = same ? { text: `✓ the same answer, asked again here in ${r.ms < 1 ? "<1" : Math.round(r.ms)} ms`, cls: "ok" } : { text: "✗ your browser's answer differs", cls: "no" };
      checked.set(sp.id, c);
      if (data.steps[st.i] === sp) { check.textContent = c.text; check.classList.add(c.cls); }
    } catch (e) {
      check.textContent = `could not ask: ${e.message}`;
      check.classList.add("no");
    }
  }

  const steps = data.steps.map((sp) => ({
    cap: sp.cap,
    dwell: sp.id === "depth" ? 5200 : 3800,
    at(st) {
      draw[sp.id](st);
      if (st.fast) return;
      qEl.textContent = sp.sparql.replace(/^PREFIX[^\n]*\n/gm, "").trim();
      renderAnswer(aEl, sp.answer, { compact: true });
      verify(st);
    },
  }));
  scene(host, { steps, onReset: reset });
  void show;
}
