// /live/: the pipeline drawn and driven by a real build in the Worker. Each stage's number is this run's, counted as
// the Worker reports it, and under the stages is where the run's time went; the build's digests are drawn beside the
// command line's; and shop's orders.py can be changed and built again, with the growth of each function asked of the
// build made here and drawn, and what the change did to each bound.
import "./live.css";
import "../os/drawn.css";
import { el, svg, clear, fmt, esc, fit, GROWTH, GLABEL } from "../site/svg.js";
import { whenSeen, whileSeen, reducedMotion } from "../site/scene.js";
import { SHAPE, pathOf } from "../site/shapes.js";
import { os, builds } from "../os/client.js";
import { panel } from "../os/panel.js";
import { codefield } from "../site/codefield.js";
import { highlight } from "../site/highlight.js";
import { digestCard } from "./fp.js";
import LIVE from "../data/gen/live.json";

const circ = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
// the first stage did not run in this tab: here git made the archive when the site was built; on your machine the
// relay ontosys ships streams it from a commit as git writes it
const STAGES = [
  LIVE.relay ? { id: "relay", t: "git archive", s: "a commit, as git writes it", planned: true, note: "when the site was built" } : { id: "relay", t: "relay", s: "any repository, streamed", planned: true, note: "to come" },
  { id: "fetch", t: "fetch", s: "bytes as they arrive" },
  { id: "gunzip", t: "gunzip", s: "the browser's own stream" },
  { id: "tar", t: "tar reader", s: "a file at a time" },
  { id: "build", t: "build(files)", s: "ontosys in WebAssembly" },
  { id: "opfs", t: "keep", s: "gzipped, by its digest" },
  { id: "query", t: "query()", s: "SPARQL over the build" },
];
const IC = {
  relay: `${circ(6.5, 6, 2.4)}${circ(6.5, 18, 2.4)}${circ(17.5, 8, 2.4)}M6.5 8.400v7.200M17.5 10.400c0 4.5-11 2-11 5.2`,
  fetch: "M12 4v11M7.5 10.500L12 15l4.5-4.500M5 19.500h14",
  gunzip: "M10 4H5v5M14 4h5v5M10 20H5v-5M14 20h5v-5M5 4l5.5 5.500M19 4l-5.5 5.500M5 20l5.5-5.500M19 20l-5.5-5.5",
  tar: "M8 3h7l4 4v10H8zM15 3v4h4M5 7v14h11",
  build: "M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.5 8-4.500M12 12v9",
  opfs: "M5 6c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3zM5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3",
  query: `${circ(10.5, 10.5, 6.5)}M15.5 15.500L20 20`,
};
// what travels between two stages: bytes are squares, files circles, and what a build makes of them hexagons
const CARGO = { fetch: "square", gunzip: "square", tar: "circle", build: "hexagon", opfs: "hexagon" };
// where a run's time went, in the order it went
const SPLIT = [["worker", "start the Worker"], ["stream", "fetch, unpack"], ["build", "build"], ["digest", "digest"], ["opfs", "keep"], ["ask", "load, ask"]];
const bytes = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : n >= 1e3 ? `${(n / 1e3).toFixed(1)} KB` : `${fmt(n)} bytes`);
const ms = (x) => (x < 1 ? "<1 ms" : x < 1000 ? `${Math.round(x)} ms` : `${(x / 1000).toFixed(2)} s`);

const pipeHost = document.getElementById("pipe-svg");
const cap = document.getElementById("pipe-cap");
const pipe = pipeHost ? drawPipe(pipeHost) : null;
const picks = [...document.querySelectorAll("[data-build]")];
const same = document.getElementById("live-same");
const facts = document.getElementById("live-facts");
const detail = document.getElementById("live-detail");
const diff = document.getElementById("live-diff");
const edRoot = document.getElementById("live-ed");
const edSaid = document.getElementById("live-edsaid");
const editBtns = [...document.querySelectorAll("[data-edit]")];
const setNote = document.getElementById("live-setnote");
const buttons = () => [...document.querySelectorAll("[data-build], #live-rebuild, [data-edit]")];
let busy = false;

// ---- the figure ------------------------------------------------------------------------------------------------

const SHORT = { "unpacked in transit": "in transit", "when the site was built": "at site build" };

function drawPipe(host) {
  const S = Object.fromEntries(STAGES.map((st) => [st.id, { state: "", num: st.planned ? st.note : null }]));
  let time = null, running = false, lastChunk = 0, width = 0, geo = null, cargo = null;

  function draw() {
    const W = Math.max(300, Math.min(1200, Math.round(host.clientWidth || 900)));
    const down = W < 720, n = STAGES.length;
    clear(host);
    let s, at, H;
    if (!down) {
      const r = W < 900 ? 19 : 22, pad = W < 900 ? 56 : 78, y = 66, gap = (W - 2 * pad) / (n - 1);
      H = 268;
      s = svg(W, H, label(), host);
      at = STAGES.map((_, i) => ({ x: pad + i * gap, y }));
      const fx = at[1].x - gap * 0.42;
      el("rect", { x: fx, y: 6, width: W - fx - 6, height: H - 12, rx: 16, class: "lp-tab" }, s);
      el("text", { x: fx + 14, y: 24, class: "lp-tabt", text: "your browser · this tab · a Web Worker" }, s);
      el("text", { x: W - 20, y: 24, class: "lp-tabt", "text-anchor": "end", text: W < 860 ? "sent nowhere" : "nothing in it is sent anywhere" }, s);
      edges(s, at, r, false);
      cargo = el("g", {}, s);
      STAGES.forEach((st, i) => {
        const g = node(s, st, at[i], r);
        el("text", { x: at[i].x, y: y + r + 20, class: "lp-t", "text-anchor": "middle", text: st.t }, g);
        el("text", { x: at[i].x, y: y + r + 36, class: "lp-s", "text-anchor": "middle", text: fit(st.s, Math.floor(gap / 6.1)) }, g);
        el("text", { x: at[i].x, y: y + r + 56, class: `lp-n${st.planned ? " planned" : ""}`, "text-anchor": "middle", text: fit(S[st.id].num ?? "·", Math.floor(gap / 6.3)) }, g);
      });
      split(s, fx + 18, 196, W - fx - 42, false);
      geo = { at, down };
    } else {
      const r = 17, x = 34, y0 = 46, step = 56;
      H = y0 + n * step + 62;
      s = svg(W, H, label(), host);
      at = STAGES.map((_, i) => ({ x, y: y0 + i * step }));
      el("rect", { x: 5, y: at[1].y - 34, width: W - 10, height: H - at[1].y + 28, rx: 14, class: "lp-tab" }, s);
      el("text", { x: W - 16, y: at[1].y - 17, class: "lp-tabt", "text-anchor": "end", text: "this tab · a Web Worker" }, s);
      edges(s, at, r, true);
      cargo = el("g", {}, s);
      STAGES.forEach((st, i) => {
        const g = node(s, st, at[i], r);
        el("text", { x: x + 30, y: at[i].y - 2, class: "lp-t", text: st.t }, g);
        el("text", { x: x + 30, y: at[i].y + 14, class: "lp-s", text: fit(st.s, Math.floor((W - 170) / 5.8)) }, g);
        el("text", { x: W - 18, y: at[i].y + 4, class: `lp-n${st.planned ? " planned" : ""}`, "text-anchor": "end", text: fit(SHORT[S[st.id].num] || S[st.id].num || "·", 16) }, g);
      });
      split(s, 20, y0 + n * step - 6, W - 40, true);
      geo = { at, down };
    }
  }
  const label = () => `The live page's pipeline: ${STAGES.map((st) => st.t).join(", ")}, each with this run's numbers, and where the run's time went`;
  function edges(s, at, r, down) {
    const mk = `lpa${Math.random().toString(36).slice(2, 7)}`;
    const m = el("marker", { id: mk, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto" }, el("defs", {}, s));
    el("path", { d: "M0,0 L10,5 L0,10 z", class: "lp-head" }, m);
    for (let i = 0; i < at.length - 1; i++) {
      const a = at[i], b = at[i + 1];
      el("line", down ? { x1: a.x, y1: a.y + r + 4, x2: b.x, y2: b.y - r - 6 } : { x1: a.x + r + 5, y1: a.y, x2: b.x - r - 7, y2: b.y }, s).setAttribute("class", `lp-edge${i === 0 ? " in" : ""}`);
      s.lastChild.setAttribute("marker-end", `url(#${mk})`);
    }
  }
  function node(s, st, p, r) {
    const g = el("g", { class: `lp-node ${S[st.id].state}${st.planned ? " planned" : ""} lp-${st.id}` }, s);
    el("circle", { cx: p.x, cy: p.y, r, class: "lp-c" }, g);
    const k = (r * 1.12) / 24;
    el("path", { d: IC[st.id], class: "lp-ic", transform: `translate(${(p.x - 12 * k).toFixed(1)} ${(p.y - 12 * k).toFixed(1)}) scale(${k.toFixed(3)})` }, g);
    return g;
  }
  // where the time went: one bar, a part for each thing the run did, as long as it took
  function split(s, x, y, w, small) {
    el("text", { x, y: y - 9, class: "lp-st", text: "where the time went" }, s);
    if (!time) {
      el("rect", { x, y, width: w, height: 12, rx: 6, class: "lp-bar0" }, s);
      el("text", { x: x + w, y: y - 9, class: "lp-st r", "text-anchor": "end", text: "after the run" }, s);
      return;
    }
    const total = SPLIT.reduce((a, [k]) => a + (time[k] || 0), 0) || 1;
    el("text", { x: x + w, y: y - 9, class: "lp-st r", "text-anchor": "end", text: `${ms(time.whole)} from start to answer` }, s);
    let cx = x;
    const said = [];
    SPLIT.forEach(([k, name], i) => {
      const t = time[k] || 0, pw = (t / total) * w;
      if (pw > 0.5) {
        const g = el("g", {}, s);
        el("title", { text: `${name}: ${ms(t)}` }, g);
        el("rect", { x: cx.toFixed(1), y, width: Math.max(1, pw - 1.5).toFixed(1), height: 12, rx: 3, class: `lp-part p${i}` }, g);
      }
      said.push({ name, t, x: cx, w: pw, i });
      cx += pw;
    });
    // the names under the bar, where there is room: a part's own place if it is wide enough, else in a row
    const big = said.filter((p) => p.t > 0).sort((a, b) => b.t - a.t).slice(0, small ? 3 : 6).sort((a, b) => a.i - b.i);
    const slot = w / big.length;
    big.forEach((p, j) => {
      const tx = x + j * slot;
      el("rect", { x: tx, y: y + 23, width: 8, height: 8, rx: 2, class: `lp-part p${p.i}` }, s);
      el("text", { x: tx + 12, y: y + 31, class: "lp-sl", text: fit(`${p.name} ${ms(p.t)}`, Math.floor((slot - 14) / 5.9)) }, s);
    });
  }
  function ride(from, to, kind, dur) {
    if (reducedMotion() || !geo || !cargo) return;
    const a = geo.at[STAGES.findIndex((x) => x.id === from)], b = geo.at[STAGES.findIndex((x) => x.id === to)];
    const sh = SHAPE[kind] || SHAPE.square;
    const c = el("path", { d: pathOf(sh, sh, 0, 0, 0, kind === "square" ? 5.5 : 5), class: `lp-cargo ${kind}` }, cargo);
    const t0 = performance.now();
    const step = () => {
      if (!c.isConnected) return;
      const p = Math.min(1, (performance.now() - t0) / dur);
      c.setAttribute("transform", `translate(${(a.x + (b.x - a.x) * p).toFixed(1)} ${(a.y + (b.y - a.y) * p).toFixed(1)})`);
      if (p < 1) requestAnimationFrame(step); else c.remove();
    };
    step();
  }
  // between runs, a slow trickle along the stages that run here
  whileSeen(host, () => { if (!running) ride("fetch", "query", "square", 5200); }, 1400);
  new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (w !== width) { width = w; draw(); } }).observe(host);

  const set = (id, patch) => { Object.assign(S[id], patch); draw(); };
  return {
    reset() { for (const st of STAGES) if (!st.planned) Object.assign(S[st.id], { state: "", num: null }); time = null; draw(); },
    running(on) { running = on; },
    on(id) { for (const st of STAGES) if (!st.planned && S[st.id].state === "on") S[st.id].state = ""; S[id].state = "on"; draw(); },
    ok(id, text) { set(id, text == null ? { state: "ok" } : { state: "ok", num: text }); },
    bad(id, text) { set(id, { state: "bad", num: text }); },
    // a number that changes many times a second is written in place, so the travelling shapes are not redrawn away
    num(id, text) { S[id].num = text; const t = host.querySelector(`.lp-${id} .lp-n`); if (t) t.textContent = text; else draw(); },
    chunk(from, to) { const now = performance.now(); if (now - lastChunk < 110) return; lastChunk = now; ride(from, to, CARGO[from] || "square", 700); },
    time(t) { time = t; draw(); },
  };
}

// ---- a run -----------------------------------------------------------------------------------------------------

async function run(id, edits = null) {
  if (busy) return null;
  busy = true;
  buttons().forEach((b) => (b.disabled = true));
  picks.forEach((p) => p.setAttribute("aria-pressed", String(p.dataset.build === id)));
  const b = builds[id];
  pipe?.reset();
  pipe?.running(true);
  const say = (t) => { if (cap) cap.innerHTML = t; };
  say(`Starting the Worker for <b>${esc(b.title)}</b>…`);
  const cli = Object.fromEntries(b.files.map((f) => [f.name, f.sha256]));
  if (same) same.innerHTML = b.files.map((f) => digestCard({ name: f.name, bytes: f.bytes, here: null, cli: f.sha256 })).join("");
  const t0 = performance.now();
  try {
    const ready = await os.ready;
    const tReady = performance.now();
    const seen = new Set();
    const r = await os.build(id, {
      edits,
      onProgress(p) {
        if (!seen.has(p.stage)) {
          seen.add(p.stage);
          if (p.stage === "tar") { pipe?.ok("fetch"); pipe?.ok("gunzip"); }
          if (p.stage === "build") pipe?.ok("tar");
          if (p.stage === "opfs") pipe?.ok("build");
          pipe?.on(p.stage);
        }
        if (p.stage === "fetch") { pipe?.num("fetch", bytes(p.bytes)); pipe?.chunk("fetch", "gunzip"); say(`Fetching ${esc(b.title)}'s sources: ${bytes(p.bytes)} so far…`); }
        if (p.stage === "gunzip") { pipe?.num("gunzip", bytes(p.bytes)); pipe?.chunk("gunzip", "tar"); }
        if (p.stage === "tar") { pipe?.num("tar", `${fmt(p.files)} files`); pipe?.chunk("tar", "build"); if (p.name) say(`Unpacked <code>${esc(p.name)}</code>…`); }
        if (p.stage === "build") { pipe?.num("build", "building…"); say(`Building ${fmt(p.files)} files in WebAssembly…`); }
        if (p.stage === "opfs") { pipe?.num("opfs", "keeping…"); say("Keeping the build in the private file system, each file gzipped under its digest…"); }
      },
    });
    pipe?.ok("fetch"); pipe?.ok("gunzip", r.gz ? undefined : "unpacked in transit"); pipe?.ok("tar", `${fmt(r.read.files)} files`);
    pipe?.ok("build", ms(r.ms.build));
    if (r.stored.kept) pipe?.ok("opfs", `${r.outputs.length} files kept`); else pipe?.bad("opfs", "not kept");
    pipe?.on("query");
    pipe?.chunk("build", "opfs");
    const tAsk = performance.now();
    const a = await os.ask(`tab:${id}`, "SELECT (COUNT(*) AS ?triples) WHERE { ?s ?p ?o }");
    const triples = Number(a.answer.rows[0].triples.value);
    pipe?.ok("query", `${fmt(triples)} triples`);
    const tDone = performance.now();
    pipe?.time({ worker: tReady - t0, stream: r.ms.stream, build: r.ms.build, digest: r.ms.digest, opfs: r.ms.opfs, ask: tDone - tAsk, whole: tDone - t0 });
    const equal = r.outputs.every((o) => o.sha256 === cli[o.name]);
    say(r.edited.length
      ? `Built your version of <code>${r.edited.map(esc).join(", ")}</code> in ${ms(r.ms.build)}: ${fmt(triples)} triples. Its bytes differ from the commit's, as they should.`
      : equal
        ? `Built ${esc(b.title)} in ${ms(r.ms.build)}: ${fmt(triples)} triples, <b>the command line's bytes</b>, all three files.`
        : `Built ${esc(b.title)} in ${ms(r.ms.build)}, but its bytes differ from the command line's.`);
    for (const p of picks) {
      const out = p.querySelector("[data-said]");
      if (out && p.dataset.build === id) { out.textContent = r.edited.length ? `your edit, built in ${ms(r.ms.build)}` : `built in ${ms(r.ms.build)}${equal ? " ✓ the same bytes" : ""}`; p.classList.toggle("ok", equal && !r.edited.length); }
    }
    showSame(r, cli);
    showFacts(r, { ready, triples, whole: tDone - t0, worker: tReady - t0, memory: a.memory });
    return r;
  } catch (e) {
    say(`The build stopped: ${esc(e.message)}`);
    return null;
  } finally {
    pipe?.running(false);
    busy = false;
    buttons().forEach((x) => (x.disabled = false));
  }
}

function showSame(r, cli) {
  if (!same) return;
  same.innerHTML = r.outputs.map((o) => digestCard({ name: o.name, bytes: o.bytes, here: o.sha256, cli: cli[o.name], edited: r.edited.length > 0 })).join("");
}

function showFacts(r, m) {
  if (!facts) return;
  const k = r.stored;
  const tile = (big, small) => `<div class="lv-tile"><b>${big}</b><span>${small}</span></div>`;
  facts.innerHTML = [
    tile(fmt(r.read.files), `files read, ${bytes(r.read.bytes)}`),
    tile(ms(r.ms.build), "to build, in WebAssembly"),
    tile(fmt(m.triples), "triples in the build"),
    tile(k.kept ? bytes(k.bytes) : "not kept", k.kept ? `kept gzipped, of ${bytes(k.raw)}` : esc(k.why)),
    tile(`${(m.memory / 1048576).toFixed(1)} MiB`, "of WebAssembly memory"),
    tile(ms(m.whole), "from start to answer"),
  ].join("");
  if (detail) detail.innerHTML = `ontosys ${esc(m.ready.version)}, the npm package's WebAssembly, served from this site. It read ${r.gz ? "a gzipped" : "an"} archive streamed in ${ms(r.ms.stream)} and built ${esc(r.options.project)} at <code>${esc(r.options.commit.slice(0, 12))}</code>${r.options.dirty ? ", dirty" : ""}.${k.kept ? ` The ${r.outputs.length} files it kept were read back, unpacked and checked by digest; the private file system holds ${fmt(k.files)} files of this site's, ${bytes(k.held)}.` : ""} Starting the Worker${m.worker > 50 ? " and its WebAssembly" : ""} took ${ms(m.worker)}.`;
}

// ---- the editor ------------------------------------------------------------------------------------------------

const upper = (answer) => Object.fromEntries(answer.rows.map((r) => [r.function.value, r.upper.value.split("#")[1]]));
const RANK = Object.fromEntries(GROWTH.map(([g], i) => [g, i]));
const gc = (g) => `<span class="gc ${g}">${GLABEL[g] || g}</span>`;
let commitUpper = null;
const ed = edRoot ? codefield(edRoot, { colour: (t) => highlight(t, "py"), base: LIVE.orders, onRun: () => rebuild(), onEdit: () => markEdit() }) : null;
const out = ed ? panel({ seg: document.getElementById("live-views"), fig: document.getElementById("live-growth"), chips: document.getElementById("live-chips") }) : null;

function markEdit() {
  const text = ed.value;
  const which = text === LIVE.orders ? "commit" : LIVE.edits.find((e) => e.text === text)?.id;
  for (const b of editBtns) b.setAttribute("aria-pressed", String(b.dataset.edit === which));
  const n = ed.changed();
  edSaid.textContent = text === LIVE.orders ? "the commit, as git archived it" : `${n ? `${n} line${n === 1 ? "" : "s"} added or changed` : "lines removed"}: the build will be dirty`;
  edRoot.classList.toggle("pe-dirty", text !== LIVE.orders);
  setNote?.classList.toggle("on", /\bset\(/.test(text));
}

async function rebuild() {
  const text = ed.value;
  const edits = text === LIVE.orders ? null : { "orders.py": text };
  const r = await run("shop", edits);
  if (!r) return;
  const a = await os.ask("tab:shop", LIVE.growth);
  out.show(a.answer, { ms: a.ms, memory: a.memory });
  if (!commitUpper) commitUpper = upper((await os.ask("shop", LIVE.growth)).answer);
  const now = upper(a.answer);
  // each changed function with its reasons in full: the ladder has room for only the start of them
  const said = Object.fromEntries(a.answer.rows.map((row) => [row.function.value, row.because?.value || ""]));
  const why = (f) => (said[f] ? `<small>${said[f].split(" · ").map(esc).join("<br>")}</small>` : "");
  const changes = [];
  for (const [f, g] of Object.entries(now)) {
    if (!(f in commitUpper)) changes.push(`<li class="lv-d new"><span><b>${esc(f)}</b> is new, at most ${gc(g)}</span>${why(f)}</li>`);
    else if (commitUpper[f] !== g) changes.push(`<li class="lv-d ${RANK[g] > RANK[commitUpper[f]] ? "worse" : "better"}"><span><b>${esc(f)}</b> ${gc(commitUpper[f])}<i>→</i>${gc(g)}</span>${why(f)}</li>`);
  }
  for (const f of Object.keys(commitUpper)) if (!(f in now)) changes.push(`<li class="lv-d gone"><span><b>${esc(f)}</b> is gone</span></li>`);
  diff.innerHTML = !edits ? `<span class="lv-dl">This is the commit, as the command line built it.</span>` : changes.length ? `<span class="lv-dl">Against the commit, at worst:</span><ul class="lv-ds">${changes.join("")}</ul>` : `<span class="lv-dl">Against the commit: no function's upper bound changed.</span>`;
}

if (ed) {
  document.getElementById("live-rebuild")?.addEventListener("click", rebuild);
  for (const b of editBtns) b.addEventListener("click", () => { ed.set(b.dataset.edit === "commit" ? LIVE.orders : LIVE.edits.find((e) => e.id === b.dataset.edit).text); markEdit(); rebuild(); });
  markEdit();
}
picks.forEach((p) => p.addEventListener("click", () => (p.dataset.build === "shop" && ed ? rebuild() : run(p.dataset.build))));
if (pipeHost) whenSeen(pipeHost, () => (ed ? rebuild() : run("shop")));

// the commands, copied whole
for (const b of document.querySelectorAll(".use-copy[data-copy]")) {
  if (!navigator.clipboard) continue;
  b.hidden = false;
  b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(document.getElementById(b.dataset.copy).textContent); b.textContent = "Copied"; } catch { b.textContent = "Select and copy"; }
    setTimeout(() => { b.textContent = "Copy"; }, 1600);
  });
}
