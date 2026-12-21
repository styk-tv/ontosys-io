// /query/: the workbench. A build, a question, and the answer from ontosys's WebAssembly in the Worker, drawn and
// tabled. Until the visitor touches it, it asks its own questions in turn. A folder of the visitor's own becomes a
// fourth build, made in the Worker and held there (./own.js).
import "./query.css";
import { os, builds, PREFIXES } from "../os/client.js";
import { renderAnswer } from "../os/answer.js";
import { select, fromInput, fromDrop, LIMITS } from "./own.js";
import { draw } from "./draw.js";
import { reducedMotion } from "../site/scene.js";
import data from "../data/gen/query.json";

// what a build holds, counted in the Worker: one question, since each question loads the build afresh
async function measure() {
  const r = (await os.ask("tab:own", PREFIXES + `SELECT ?fns ?calls ?triples WHERE {
  { SELECT (COUNT(DISTINCT ?f) AS ?fns) WHERE { ?f a code:AnalysedFunction } }
  { SELECT (COUNT(*) AS ?calls) WHERE { ?a code:calls ?b } }
  { SELECT (COUNT(*) AS ?triples) WHERE { ?s ?p ?o } }
}`)).answer.rows[0] || {};
  const n = (t) => Number(t?.value || 0);
  return { functions: n(r.fns), calls: n(r.calls), triples: n(r.triples) };
}

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const root = document.getElementById("qb");
if (root) mount(root);

function mount(root) {
  const ta = document.getElementById("qb-sparql");
  const run = document.getElementById("qb-run");
  const said = document.getElementById("qb-said");
  const out = document.getElementById("qb-answer");
  const files = document.getElementById("qb-files");
  const limit = document.getElementById("qb-limit");
  const P = Object.fromEntries(data.presets.map((p) => [p.id, p]));
  let view = "draw", last = null, cur = null, auto = !reducedMotion(), timer = null, seen = false;
  const radios = [...root.querySelectorAll('input[name="build"]')];
  const build = () => radios.find((r) => r.checked).value;
  const setBuild = (id) => { for (const r of radios) r.checked = r.value === id; };
  const osId = (id) => (id === "own" ? "tab:own" : id);
  const titleOf = (id) => (id === "own" ? `${own.project} (your folder)` : builds[id].title);
  let own = null; // the visitor's folder, once built: { project, sel, read, outputs, ms, memory, counts }
  let onOwnLost = null; // when a fresh Worker no longer holds it

  function showFiles(id, loaded) {
    if (id === "own") { files.innerHTML = ownReport(); return; }
    const b = builds[id];
    files.innerHTML = `<p class="note"><b>${b.title}</b>: ${b.files.map((f) => `<code>${f.name}</code> ${(f.bytes / 1e3).toFixed(f.bytes > 1e5 ? 0 : 1)} KB (${(f.gz / 1e3).toFixed(1)} KB gzipped, sha256 ${f.sha256.slice(0, 12)}…)`).join(" · ")}${loaded ? ` · fetched and unpacked in ${Math.round(loaded.ms)} ms` : ""}. Built by ontosys's command line at this site's version. ${b.about}</p>`;
  }
  function render() {
    if (!last) return;
    for (const t of root.querySelectorAll("[data-view]")) t.setAttribute("aria-pressed", String(t.dataset.view === view));
    if (view === "table") renderAnswer(out, last.answer, { ms: last.ms, memory: last.memory });
    else if (view === "json") { out.innerHTML = "<pre class='qb-json'></pre>"; out.firstChild.textContent = JSON.stringify(last.answer, null, 1).slice(0, 200000); }
    else { const kind = draw(out, last.answer); if (kind === "none") { view = "table"; render(); } }
  }
  function choose(id, b) {
    cur = id;
    for (const x of root.querySelectorAll("[data-p]")) x.setAttribute("aria-current", String(x.dataset.p === id));
    ta.value = P[id].sparql;
    if (b) setBuild(b);
  }
  async function go() {
    run.disabled = true;
    const id = build();
    said.textContent = `asking the ${titleOf(id)} build…`;
    try {
      const [loaded, r] = await Promise.all([os.load(osId(id)), os.ask(osId(id), ta.value, { limit: Number(limit.value) || undefined })]);
      last = r;
      showFiles(id, loaded);
      const rows = r.answer.rows ? r.answer.rows.length : 1;
      said.textContent = `${rows} row${rows === 1 ? "" : "s"} in ${r.ms < 1 ? "<1" : Math.round(r.ms)} ms${r.loadMs != null ? ` (the build loaded first, once, in ${Math.round(r.loadMs).toLocaleString("en-GB")} ms)` : ""} · ${(r.memory / 1048576).toFixed(1)} MiB of wasm memory`;
      render();
    } catch (e) {
      out.innerHTML = `<p class="err"></p>`;
      out.firstChild.textContent = e.message;
      if (id === "own" && /no build tab:own/.test(e.message)) onOwnLost?.();
      said.textContent = "ontosys refused it: the message says why";
    } finally { run.disabled = false; }
  }
  const stop = () => { auto = false; clearTimeout(timer); };
  // the tour: a question on the build that shows it best, every few seconds, while the workbench is in view
  const TOUR = ["depth", "calls", "growth", "findings", "complex", "members", "written", "ambiguous", "blockers"];
  let ti = 0;
  function tour() {
    if (!auto || !seen) return;
    const id = TOUR[ti++ % TOUR.length];
    choose(id, P[id].best);
    go().then(() => { if (auto) timer = setTimeout(tour, 9000); });
  }
  root.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => { stop(); const p = P[b.dataset.p]; choose(p.id, build() === "own" || p.rows[build()] > 0 ? build() : p.best); go(); }));
  radios.forEach((r) => r.addEventListener("change", () => { stop(); showFiles(build()); go(); }));
  root.querySelectorAll("[data-view]").forEach((t) => t.addEventListener("click", () => { view = t.dataset.view; render(); }));
  run.addEventListener("click", () => { stop(); go(); });
  ta.addEventListener("input", stop);
  ta.addEventListener("keydown", (e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); stop(); go(); } });
  limit.addEventListener("change", () => { stop(); go(); });
  const save = (name, text, type) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  document.getElementById("qb-dl").addEventListener("click", () => last && save(`ontosys-${cur || "answer"}.json`, JSON.stringify(last.answer, null, 1), "application/json"));
  document.getElementById("qb-csv").addEventListener("click", () => {
    if (!last || !last.answer.rows) return;
    const v = last.answer.vars, q = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
    save(`ontosys-${cur || "answer"}.csv`, [v.map(q).join(","), ...last.answer.rows.map((r) => v.map((k) => q(r[k]?.value)).join(","))].join("\n"), "text/csv");
  });
  mountOwn();
  // a question in the address (#q=<preset>&b=<build>) opens on it
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get("q") && P[h.get("q")]) { auto = false; choose(h.get("q"), builds[h.get("b")] ? h.get("b") : P[h.get("q")].best); }
  else choose("kinds", "complexity");
  showFiles(build());
  const io = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (seen && !last) { if (auto) tour(); else go(); }
    else if (seen && auto && !timer) timer = setTimeout(tour, 9000);
    else if (!seen) { clearTimeout(timer); timer = null; }
  }, { threshold: 0.2 });
  io.observe(root);

  // ---- a folder of the visitor's own ---------------------------------------------------------------------------
  function ownReport() {
    if (!own) return "";
    const { sel, read, outputs, ms, counts } = own;
    const kb = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`);
    const langs = Object.entries(sel.byLang).sort((a, b) => b[1] - a[1]).map(([l, n]) => `${l} ${n.toLocaleString("en-GB")}`).join(", ");
    const passed = sel.passed.slice(0, 6).map(([d, n]) => `<code>${esc(d)}</code>${n ? ` (${n.toLocaleString("en-GB")})` : ""}`).join(", ");
    const more = sel.passed.length > 6 ? ` and ${sel.passed.length - 6} more` : "";
    const out = outputs.map((o) => `<button type="button" class="chip" data-save="${o.name}" title="sha256 ${o.sha256}">${o.name} <small>${kb(o.bytes)}</small></button>`).join(" ");
    return `<div class="qb-own-report">
  <p class="note"><b>${esc(own.project)}</b>, your folder: ${read.files.toLocaleString("en-GB")} files read (${langs}), ${kb(read.bytes)}, in ${Math.round(ms.read)} ms; built in ${Math.round(ms.build).toLocaleString("en-GB")} ms by ontosys's WebAssembly, here, and loaded once into a store in ${Math.round(ms.load).toLocaleString("en-GB")} ms, which answers every question that follows. ${counts.functions.toLocaleString("en-GB")} functions, ${counts.calls.toLocaleString("en-GB")} calls, ${counts.triples.toLocaleString("en-GB")} triples.</p>
  <p class="note">Read as <code>ontosys build</code> reads a repository: the files git does not ignore${own.rules ? `, by the ${own.rules.toLocaleString("en-GB")} rules of the folder's own <code>.gitignore</code>, <code>.ignore</code> and <code>.git/info/exclude</code>` : ""}, and of them the sources of its languages, Markdown, and the <code>go.mod</code>, <code>package.json</code> and <code>Cargo.toml</code> files that say what an import names.${ignoredText()}${sel.passed.length ? ` Passed over, as a build passes them over: ${passed}${more}.` : ""}${sel.other ? ` ${sel.other.toLocaleString("en-GB")} other file${sel.other === 1 ? " is" : "s are"} counted by name only, as not read.` : ""}</p>
  <p class="note">The project's name in every IRI is <code>${esc(own.project)}</code>, ${own.from === "none" ? "as nothing names one" : `from ${esc(own.from)}`}, as the command line chooses it. No commit is named, so the build records none. For a checkout, these are the bytes <code>ontosys build</code> writes there but for the two lines of <code>build.nt</code> that name the commit, unless your global git excludes leave out more than the folder's own rules do. Comments, documents and commit messages are read by the command line only, so the narrative questions find nothing here.</p>
  <p class="note qb-save">The build, held in this tab gzipped (${kb(outputs.reduce((a, o) => a + o.gz, 0))} of ${kb(outputs.reduce((a, o) => a + o.bytes, 0))}): ${out}</p>
</div>`;
  }
  function ignoredText() {
    const { files: f, folders: d } = own.ignored || {};
    const part = [f ? `${f.toLocaleString("en-GB")} file${f === 1 ? "" : "s"}` : "", d ? `${d.toLocaleString("en-GB")} folder${d === 1 ? "" : "s"}` : ""].filter(Boolean).join(" and ");
    return part ? ` Left out, as git ignores them: ${part}.` : "";
  }
  function mountOwn() {
    const box = document.getElementById("qb-own");
    if (!box) return;
    const radio = box.querySelector('input[value="own"]');
    const pick = document.getElementById("qb-pick");
    const forget = document.getElementById("qb-forget");
    const input = document.getElementById("qb-dir");
    const ownSaid = document.getElementById("qb-own-said");
    const tell = (text) => { ownSaid.textContent = text; said.textContent = text; };
    let busy = false;

    async function take(got) {
      if (busy) return;
      stop();
      const sel = select(got.found);
      for (const d of got.skipped || []) sel.passed.push([d, 0]);
      const project = got.project.name;
      if (!sel.sources) { tell(`No file of a language ontosys reads (Go, Rust, Python, TypeScript, JavaScript, C) in ${got.name || "what was dropped"}${sel.passed.length ? ", outside the folders a build passes over" : ""}.`); return; }
      if (sel.files.length > LIMITS.files || sel.bytes > LIMITS.bytes) {
        tell(`${sel.files.length.toLocaleString("en-GB")} files, ${(sel.bytes / 1048576).toFixed(1)} MB: more than this page builds (${LIMITS.files.toLocaleString("en-GB")} files, ${LIMITS.bytes / 1048576} MB). Choose a folder inside it, or use the command line.`);
        return;
      }
      busy = true; pick.disabled = true; run.disabled = true;
      const t0 = performance.now();
      let stage = "read", tick = null;
      const clock = () => `${((performance.now() - t0) / 1000).toFixed(1)} s`;
      try {
        if (own) { await os.forget("tab:own").catch(() => {}); own = null; }
        tell(`Reading ${sel.files.length.toLocaleString("en-GB")} files of ${project}…`);
        tick = setInterval(() => {
          if (stage === "build") tell(`Building ${sel.files.length.toLocaleString("en-GB")} files of ${project} in WebAssembly… ${clock()}`);
          else if (stage === "load") tell(`Loading the build of ${project} into a store, once… ${clock()}`);
        }, 100);
        const r = await os.own(sel.files, sel.named, { project }, {
          onProgress: (p) => {
            stage = p.stage;
            if (p.stage === "read") tell(`Reading ${p.files.toLocaleString("en-GB")} of ${p.of.toLocaleString("en-GB")} files of ${project}…`);
          },
        });
        clearInterval(tick);
        tell(`Counting what the build holds…`);
        const counts = await measure();
        own = { project, from: got.project.from, ignored: got.ignored, rules: got.rules, sel, read: r.read, outputs: r.outputs, ms: r.ms, memory: r.memory, counts };
        radio.disabled = false;
        forget.hidden = false;
        pick.textContent = "Another folder";
        ownSaid.textContent = `${project}: ${counts.functions.toLocaleString("en-GB")} functions, ${counts.triples.toLocaleString("en-GB")} triples, built in ${(r.ms.build / 1000).toFixed(1)} s`;
        choose("growth", "own");
        showFiles("own");
        await go();
      } catch (e) {
        clearInterval(tick);
        tell(`ontosys refused ${project}: ${e.message}`);
        if (!own) { radio.disabled = true; if (radio.checked) { setBuild(radios[0].value); showFiles(radios[0].value); } }
      } finally { busy = false; pick.disabled = false; run.disabled = false; }
    }

    pick.addEventListener("click", () => input.click());
    input.addEventListener("change", () => {
      const list = [...input.files];
      input.value = "";
      if (!list.length || busy) return;
      tell(`Looking through ${list.length.toLocaleString("en-GB")} files…`);
      fromInput(list).then(take, (err) => tell(`Could not read the folder: ${err.message}`));
    });
    const letGo = (text) => {
      own = null;
      radio.disabled = true; forget.hidden = true; pick.textContent = "Choose a folder";
      ownSaid.textContent = text;
      if (radio.checked) { setBuild(radios[0].value); showFiles(radios[0].value); go(); }
    };
    forget.addEventListener("click", async () => {
      await os.forget("tab:own").catch(() => {});
      letGo("Forgotten: nothing of it is held here now");
    });
    onOwnLost = () => letGo("The WebAssembly was started again after an error, and your folder went with it: choose it again");
    // a drop anywhere on the workbench
    const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
    root.addEventListener("dragover", (e) => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = "copy"; root.classList.add("qb-dropping"); });
    root.addEventListener("dragleave", (e) => { if (!root.contains(e.relatedTarget)) root.classList.remove("qb-dropping"); });
    root.addEventListener("drop", (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      root.classList.remove("qb-dropping");
      const walking = fromDrop(e.dataTransfer.items); // the items are only readable during the event
      if (busy) return;
      tell("Looking through what was dropped…");
      walking.then(take, (err) => tell(`Could not read what was dropped: ${err.message}`));
    });
    // the outputs, as files
    files.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-save]");
      if (!b || !own) return;
      const { data } = await os.bytes("tab:own", b.dataset.save);
      save(`${own.project}-${b.dataset.save}`, data, "application/n-triples");
    });
  }
}
