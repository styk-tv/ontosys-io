// /live/: the pipeline drawn and driven by a real build in the Worker. Each stage's number is this run's, counted as
// the Worker reports it; the build's digests are compared with the command line's; and shop's orders.py can be changed
// and built again, with the growth of each function asked of the build made here.
import "./live.css";
import { el, svg, fmt, esc, GLABEL } from "../site/svg.js";
import { whenSeen, whileSeen, reducedMotion } from "../site/scene.js";
import { os, builds } from "../os/client.js";
import { renderAnswer } from "../os/answer.js";
import LIVE from "../data/gen/live.json";

// the first stage did not run in this tab: here git made the archive when the site was built; on your machine the
// relay ontosys ships streams it from a commit as git writes it
const STAGES = [
  LIVE.relay ? { id: "relay", t: "git archive", s: "a commit, as git writes it", planned: true, note: "at site build" } : { id: "relay", t: "relay", s: "any repository, streamed", planned: true, note: "to come", hot: true },
  { id: "fetch", t: "fetch", s: "bytes as they arrive" },
  { id: "gunzip", t: "DecompressionStream", s: "gzip, the browser's own" },
  { id: "tar", t: "tar reader", s: "a file at a time" },
  { id: "build", t: "build(files)", s: "ontosys in WebAssembly" },
  { id: "opfs", t: "private file system", s: "each file gzipped, by its digest" },
  { id: "query", t: "query()", s: "SPARQL over the build" },
];
const bytes = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : n >= 1e3 ? `${(n / 1e3).toFixed(1)} KB` : `${fmt(n)} bytes`);
const ms = (x) => (x < 1 ? "<1 ms" : x < 1000 ? `${Math.round(x)} ms` : `${(x / 1000).toFixed(2)} s`);

const pipeHost = document.getElementById("pipe-svg");
const cap = document.getElementById("pipe-cap");
const pipe = pipeHost ? drawPipe(pipeHost) : null;
const picks = [...document.querySelectorAll("[data-build]")];
const same = document.getElementById("live-same");
const facts = document.getElementById("live-facts");
const src = document.getElementById("live-src");
const growth = document.getElementById("live-growth");
const diff = document.getElementById("live-diff");
const buttons = () => [...document.querySelectorAll("[data-build], #live-rebuild, [data-edit], #live-reset")];
let busy = false;

// ---- the figure ------------------------------------------------------------------------------------------------

function drawPipe(host) {
  const W = 1100, H = 236, n = STAGES.length, pad = 20, gap = 16;
  const w = (W - pad * 2 - gap * (n - 1)) / n, y = 56, h = 96;
  const s = svg(W, H, `The live page's pipeline: ${LIVE.relay ? "git archive (made when the site was built)" : "relay (to come)"}, fetch, gunzip, tar, build, private file system, query, each with this run's numbers`, host);
  const lineY = y + h / 2;
  el("line", { x1: pad + w, x2: W - pad, y1: lineY, y2: lineY, class: "e flow live-wire" }, s);
  el("text", { x: pad, y: 28, class: "t s", text: "a repository's files at a commit → their graph, built in this tab" }, s);
  const parts = {};
  STAGES.forEach((st, i) => {
    const x = pad + i * (w + gap);
    const g = el("g", { class: `live-stage${st.planned ? " planned" : ""}` }, s);
    el("rect", { x, y, width: w, height: h, rx: 12, class: `n ${st.id === "build" ? "fn" : st.id === "query" ? "lit" : ""}` }, g);
    el("text", { x: x + w / 2, y: y + 40, class: "t b c", text: st.t }, g);
    el("text", { x: x + w / 2, y: y + 60, class: "t s c", text: st.s }, g);
    const num = el("text", { x: x + w / 2, y: y + h + 24, class: `t s c ${st.hot ? "hot" : st.planned ? "" : "live-num"}`, text: st.planned ? st.note : "·" }, g);
    parts[st.id] = { g, num, x: x + w / 2 };
  });
  const chunks = el("g", {}, s);
  const ride = (from, to, cls, dur) => {
    if (reducedMotion()) return;
    const c = el("rect", { x: from - 6, y: lineY - 6, width: 12, height: 12, rx: 3, class: `live-chunk ${cls}` }, chunks);
    const t0 = performance.now();
    const step = () => {
      const p = Math.min(1, (performance.now() - t0) / dur);
      c.setAttribute("x", (from - 6 + (to - from) * p).toFixed(1));
      if (p < 1) requestAnimationFrame(step); else c.remove();
    };
    requestAnimationFrame(step);
  };
  let running = false, lastChunk = 0;
  // between runs, a slow trickle along the stages that run here
  whileSeen(host, () => { if (!running) ride(parts.fetch.x, parts.query.x, "idle", 5200); }, 900);
  return {
    reset() { for (const st of STAGES) if (!st.planned) { parts[st.id].num.textContent = "·"; parts[st.id].g.classList.remove("on", "ok", "bad"); } },
    running(on) { running = on; },
    on(id) { for (const st of STAGES) parts[st.id].g.classList.toggle("on", st.id === id); },
    ok(id, text) { parts[id].g.classList.remove("on"); parts[id].g.classList.add("ok"); if (text != null) parts[id].num.textContent = text; },
    bad(id, text) { parts[id].g.classList.remove("on"); parts[id].g.classList.add("bad"); parts[id].num.textContent = text; },
    num(id, text) { parts[id].num.textContent = text; },
    chunk(from, to) { const now = performance.now(); if (now - lastChunk < 110) return; lastChunk = now; ride(parts[from].x, parts[to].x, "", 700); },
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
    pipe?.chunk("build", "query");
    const a = await os.ask(`tab:${id}`, "SELECT (COUNT(*) AS ?triples) WHERE { ?s ?p ?o }");
    const triples = Number(a.answer.rows[0].triples.value);
    pipe?.ok("query", `${fmt(triples)} triples`);
    const tDone = performance.now();
    const cli = Object.fromEntries(b.files.map((f) => [f.name, f.sha256]));
    const equal = r.outputs.every((o) => o.sha256 === cli[o.name]);
    say(r.edited.length
      ? `Built your version of <code>${r.edited.map(esc).join(", ")}</code> in ${ms(r.ms.build)}: ${fmt(triples)} triples. Its bytes differ from the commit's, as they should.`
      : equal
        ? `Built ${esc(b.title)} in ${ms(r.ms.build)}: ${fmt(triples)} triples, <b>the command line's bytes</b>, all three files.`
        : `Built ${esc(b.title)} in ${ms(r.ms.build)}, but its bytes differ from the command line's.`);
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
  same.innerHTML = r.outputs.map((o) => {
    const ok = o.sha256 === cli[o.name];
    return `<tr><td><code>${esc(o.name)}</code></td><td class="num">${fmt(o.bytes)}</td><td><code title="${o.sha256}">${o.sha256.slice(0, 16)}…</code></td><td><code title="${cli[o.name]}">${cli[o.name].slice(0, 16)}…</code></td><td>${ok ? '<span class="live-ok">same</span>' : `<span class="live-no">${r.edited.length ? "your edit" : "differs"}</span>`}</td></tr>`;
  }).join("");
}

function showFacts(r, m) {
  if (!facts) return;
  const k = r.stored;
  facts.innerHTML = [
    ["ontosys", `${esc(m.ready.version)}, the npm package's WebAssembly, served from this site`],
    ["read", `${fmt(r.read.files)} files, ${bytes(r.read.bytes)}, from ${r.gz ? "a gzipped" : "an"} archive streamed in ${ms(r.ms.stream)}`],
    ["built", `${ms(r.ms.build)} in WebAssembly, for ${esc(r.options.project)} at <code>${esc(r.options.commit.slice(0, 12))}</code>${r.options.dirty ? ", dirty" : ""}`],
    ["kept", k.kept ? `${r.outputs.length} files gzipped, ${bytes(k.bytes)} of ${bytes(k.raw)}, read back, unpacked and checked by digest; the private file system holds ${fmt(k.files)} files of this site's, ${bytes(k.held)}` : `not kept: ${esc(k.why)}`],
    ["asked", `${fmt(m.triples)} triples`],
    ["WebAssembly memory", `${(m.memory / 1048576).toFixed(1)} MiB, as the module reports it`],
    ["from start to answer", `${ms(m.whole)}, of which ${ms(m.worker)} starting the Worker${m.worker > 50 ? " and its WebAssembly" : ""}`],
  ].map(([a, v]) => `<tr><th>${a}</th><td>${v}</td></tr>`).join("");
}

// ---- the editor ------------------------------------------------------------------------------------------------

const upper = (answer) => Object.fromEntries(answer.rows.map((r) => [r.function.value, r.upper.value.split("#")[1]]));
let commitUpper = null;

async function rebuild() {
  const text = src.value;
  const edits = text === LIVE.orders ? null : { "orders.py": text };
  const r = await run("shop", edits);
  if (!r) return;
  const a = await os.ask("tab:shop", LIVE.growth);
  renderAnswer(growth, a.answer, { compact: true });
  if (!commitUpper) commitUpper = upper((await os.ask("shop", LIVE.growth)).answer);
  const now = upper(a.answer);
  const changes = [];
  for (const [f, g] of Object.entries(now)) {
    if (!(f in commitUpper)) changes.push(`<b>${esc(f)}</b> is new, at most ${GLABEL[g]}`);
    else if (commitUpper[f] !== g) changes.push(`<b>${esc(f)}</b> ${GLABEL[commitUpper[f]]} → ${GLABEL[g]}`);
  }
  for (const f of Object.keys(commitUpper)) if (!(f in now)) changes.push(`<b>${esc(f)}</b> is gone`);
  diff.innerHTML = !edits ? "This is the commit, as built by the command line." : changes.length ? `Against the commit: ${changes.join("; ")}.` : "Against the commit: no function's upper bound changed.";
}

if (src) {
  document.getElementById("live-rebuild")?.addEventListener("click", rebuild);
  document.getElementById("live-reset")?.addEventListener("click", () => { src.value = LIVE.orders; rebuild(); });
  for (const b of document.querySelectorAll("[data-edit]")) b.addEventListener("click", () => { src.value = LIVE.edits.find((e) => e.id === b.dataset.edit).text; rebuild(); });
  src.addEventListener("keydown", (e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); rebuild(); } });
}
picks.forEach((p) => p.addEventListener("click", () => (p.dataset.build === "shop" ? rebuild() : run(p.dataset.build))));
if (pipeHost) whenSeen(pipeHost, () => rebuild());
