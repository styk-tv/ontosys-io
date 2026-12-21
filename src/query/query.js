// /query/: the workbench. A build, a question, and the answer from ontosys's WebAssembly in the Worker, drawn by its
// shape (../os/drawn.js), tabled, or as JSON. Until the visitor touches it, it asks its own questions in turn. A
// folder of the visitor's own becomes a fourth build, made in the Worker and held there (./own.js). Above it, where
// the bytes go (./pipe.js); below it, the same question at the command line and from the packages.
import "./query.css";
import { os, builds, PREFIXES } from "../os/client.js";
import { editor } from "../site/editor.js";
import { panel } from "../os/panel.js";
import { highlight } from "../site/highlight.js";
import { select, fromInput, fromDrop, LIMITS } from "./own.js";
import { pipe } from "./pipe.js";
import { reducedMotion } from "../site/scene.js";
import data from "../data/gen/query.json";

// what a build holds, counted in the Worker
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
const fmt = (n) => Number(n).toLocaleString("en-GB");
const kb = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`);

const root = document.getElementById("qb");
if (root) mount(root);

function mount(root) {
  const said = document.getElementById("qb-said");
  const files = document.getElementById("qb-files");
  const about = document.getElementById("qb-about");
  const on = document.getElementById("qb-on");
  const P = Object.fromEntries(data.presets.map((p) => [p.id, p]));
  const radios = [...root.querySelectorAll('input[name="build"]')];
  const qbtns = [...root.querySelectorAll("[data-p]")];
  const build = () => radios.find((r) => r.checked).value;
  const setBuild = (id) => { for (const r of radios) r.checked = r.value === id; };
  const osId = (id) => (id === "own" ? "tab:own" : id);
  const titleOf = (id) => (id === "own" ? `${own.project}, your folder` : builds[id].title);
  let cur = null, auto = !reducedMotion(), timer = null, seen = false, limit = 500;
  let own = null; // the visitor's folder, once built: { project, sel, read, outputs, ms, memory, counts }
  let onOwnLost = null; // when a fresh Worker no longer holds it
  const fetched = new Set(); // builds this tab has fetched already: asked again, they are held
  const DWELL = 9000;

  const ed = editor(document.getElementById("qb-ed"), { onRun: () => { stop(); go(); }, onEdit: () => { stop(); anywhere(); } });
  const pn = panel({ seg: document.getElementById("qb-views"), fig: document.getElementById("qb-answer"), chips: document.getElementById("qb-chips"), json: true });
  const pp = pipe(document.getElementById("qpipe-svg"));
  let engine = false; // what the WebAssembly is, once the first question has started it
  for (const m of root.querySelectorAll(".qb-meter[data-m] i")) m.style.width = `${m.parentNode.dataset.m}%`;

  // ---- the build, and what each question gives on it ----------------------------------------------------------
  function showBuild(id) {
    for (const r of radios) r.closest(".qb-build")?.classList.toggle("on", r.checked);
    on.textContent = id === "own" ? `${own.project}, your folder` : builds[id].title;
    about.textContent = id === "own" ? `Your folder, ${own.project}: built in this tab by ontosys's WebAssembly, and held here until you forget it.` : builds[id].about;
    for (const n of root.querySelectorAll("[data-n]")) {
      const c = id === "own" ? null : P[n.dataset.n].rows[id];
      n.textContent = c == null ? "" : c > 0 ? fmt(c) : "–";
      n.closest(".qb-p").classList.toggle("none", c === 0 || c === -1);
      n.closest(".qb-p").title = c === 0 ? `Nothing in ${builds[id].title}: chosen here, it opens on ${builds[P[n.dataset.n].best].title}` : "";
    }
    showFiles(id);
    if (id === "own") pp.set({ own: true, from: `${fmt(own.read.files)} files · ${kb(own.read.bytes)}`, fetchMs: own.ms.read + own.ms.build, fetchHeld: false });
    else {
      const b = builds[id];
      pp.set({ own: false, from: `${b.files.length} files · ${kb(b.files.reduce((a, f) => a + f.gz, 0))}`, fetchMs: null, fetchHeld: false, storeMs: null, storeHeld: false, askMs: null, rows: null });
    }
  }
  function showFiles(id, loaded) {
    if (id === "own") { files.innerHTML = ownReport(); return; }
    const b = builds[id];
    const max = Math.max(...b.files.map((f) => f.bytes));
    files.innerHTML = `<div class="qb-fl">${b.files.map((f) => `<span class="qb-f" title="sha256 ${f.sha256}"><code>${f.name}</code><i class="qb-fb" data-w="${Math.max(3, Math.round((100 * f.bytes) / max))}" data-g="${Math.max(2, Math.round((100 * f.gz) / f.bytes))}"><i></i></i><small>${kb(f.bytes)}, ${kb(f.gz)} gzipped · ${f.sha256.slice(0, 10)}…</small></span>`).join("")}</div>
  <p class="note">${esc(b.title)}: built by ontosys's command line at this site's version, and served gzipped${loaded ? `; fetched and unpacked in ${Math.round(loaded.ms)} ms` : ""}. Each bar is a file's size, its darker part what was sent.</p>`;
    for (const bar of files.querySelectorAll(".qb-fb")) { bar.style.width = `${bar.dataset.w}%`; bar.firstChild.style.width = `${bar.dataset.g}%`; }
  }

  // ---- asking ----------------------------------------------------------------------------------------------------
  function choose(id, b) {
    cur = id;
    for (const x of qbtns) x.setAttribute("aria-current", String(x.dataset.p === id));
    ed.set(P[id].body);
    if (b && b !== build()) { setBuild(b); showBuild(b); }
    anywhere();
  }
  async function go() {
    ed.busy(true);
    const id = build();
    const { text, offset } = ed.full();
    said.textContent = `asking ${titleOf(id)}…`;
    pp.set({ busy: true });
    try {
      const first = id !== "own" && !fetched.has(id);
      const [loaded, r] = await Promise.all([os.load(osId(id)), os.ask(osId(id), text, { limit: limit || undefined })]);
      if (id !== "own") fetched.add(id);
      if (!engine) { engine = true; os.ready.then((w) => pp.set({ version: w.version, wasmMs: w.loadMs })).catch(() => {}); }
      const rows = r.answer.kind === "ask" ? 1 : r.answer.rows.length;
      pn.show(r.answer, { ms: r.ms, loadMs: r.loadMs, memory: r.memory });
      if (id !== "own") showFiles(id, first ? loaded : null);
      said.textContent = `${fmt(rows)} row${rows === 1 ? "" : "s"} in ${r.ms < 1 ? "<1" : Math.round(r.ms)} ms`;
      pp.set({
        busy: false,
        ...(id === "own" ? {} : { fetchMs: first ? loaded.ms : null, fetchHeld: !first }),
        storeMs: r.loadMs, storeHeld: r.loadMs == null,
        askMs: r.ms,
        rows: r.answer.kind === "ask" ? (r.answer.boolean ? "yes" : "no") : `${fmt(rows)} row${rows === 1 ? "" : "s"}`,
      });
    } catch (e) {
      ed.error(e.message, offset);
      pn.fail("ontosys refused the question: the editor above says where, and why.");
      if (id === "own" && /no build tab:own/.test(e.message)) onOwnLost?.();
      said.textContent = "ontosys refused it: the editor says why";
      pp.set({ busy: false, askMs: null, rows: "refused" });
    } finally { ed.busy(false); }
  }

  // ---- the tour: a question on the build that shows it best, in turn, while the workbench is in view -------------
  const TOUR = ["depth", "reach", "growth", "findings", "complex", "cycles", "estimates", "members", "written", "fanin", "build", "blockers"];
  let ti = 0;
  function countdown() {
    for (const b of qbtns) b.classList.remove("timing");
    if (!auto || !seen) return;
    const b = qbtns.find((x) => x.dataset.p === cur);
    if (!b) return;
    void b.offsetWidth;
    b.classList.add("timing");
  }
  function stop() { auto = false; clearTimeout(timer); countdown(); }
  function tour() {
    if (!auto || !seen) return;
    const id = TOUR[ti++ % TOUR.length];
    choose(id, P[id].best);
    go().then(() => { if (auto && seen) { countdown(); timer = setTimeout(tour, DWELL); } });
  }
  qbtns.forEach((b) => b.addEventListener("click", () => {
    stop();
    const p = P[b.dataset.p];
    choose(p.id, build() === "own" || p.rows[build()] > 0 ? build() : p.best);
    go();
  }));
  radios.forEach((r) => r.addEventListener("change", () => { stop(); showBuild(build()); go(); }));
  const lim = document.getElementById("qb-limit");
  lim.addEventListener("click", (e) => {
    const b = e.target.closest("[data-l]");
    if (!b) return;
    limit = Number(b.dataset.l);
    for (const x of lim.querySelectorAll("[data-l]")) { const sel = x === b; x.setAttribute("aria-checked", String(sel)); x.setAttribute("aria-selected", String(sel)); }
    stop(); go();
  });
  const save = (name, text, type) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  document.getElementById("qb-dl").addEventListener("click", () => pn.answer && save(`ontosys-${cur || "answer"}.json`, JSON.stringify(pn.answer, null, 1), "application/json"));
  document.getElementById("qb-csv").addEventListener("click", () => {
    const a = pn.answer;
    if (!a || !a.rows) return;
    const q = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
    save(`ontosys-${cur || "answer"}.csv`, [a.vars.map(q).join(","), ...a.rows.map((r) => a.vars.map((k) => q(r[k]?.value)).join(","))].join("\n"), "text/csv");
  });

  // ---- the same question, anywhere ------------------------------------------------------------------------------
  const any = document.getElementById("any");
  function anywhere() {
    if (!any) return;
    const full = ed.full().text;
    const sh = full.replace(/'/g, `'\\''`);
    const code = {
      cli: `# at the top of a git repository, after ontosys build\nontosys query --format json '${sh}'`,
      js: `import { load } from "ontosys";\n\nconst built = load({ "graph.nt": graph, "complexity.nt": complexity });\nconst r = built.query(\`${full.replace(/`/g, "\\`").replace(/\$\{/g, "\\${")}\`);`,
      py: `import ontosys\n\nbuilt = ontosys.load({"graph.nt": graph, "complexity.nt": complexity})\nr = built.query("""${full.replace(/"""/g, '\\"\\"\\"')}""")`,
    };
    for (const pre of any.querySelectorAll("pre[data-hl]")) pre.firstChild.innerHTML = highlight(code[pre.id.replace("any-code-", "")], pre.dataset.hl);
  }
  if (any) {
    const tabs = [...any.querySelectorAll("[role=tab]")];
    const pick = (t) => {
      for (const x of tabs) { const sel = x === t; x.setAttribute("aria-selected", String(sel)); x.tabIndex = sel ? 0 : -1; document.getElementById(x.getAttribute("aria-controls")).hidden = !sel; }
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => pick(t));
      t.addEventListener("keydown", (e) => {
        const j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
        if (j == null) return;
        e.preventDefault();
        const to = tabs[(j + tabs.length) % tabs.length];
        to.focus(); pick(to);
      });
    });
    any.querySelector(".use-tabs").hidden = false;
    any.classList.add("tabbed");
    pick(tabs[0]);
    for (const b of any.querySelectorAll(".use-copy")) {
      b.hidden = false;
      b.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(document.getElementById(b.dataset.copy).textContent); b.textContent = "Copied"; }
        catch { b.textContent = "Select and copy"; }
        setTimeout(() => { b.textContent = "Copy"; }, 1600);
      });
    }
  }

  mountOwn();
  // a question in the address (#q=<preset>&b=<build>) opens on it
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get("q") && P[h.get("q")]) { auto = false; choose(h.get("q"), builds[h.get("b")] ? h.get("b") : P[h.get("q")].best); }
  else choose("depth", P.depth.best);
  showBuild(build());
  let asked = false;
  new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    clearTimeout(timer);
    if (seen && !asked) {
      asked = true;
      ti = TOUR.indexOf(cur) + 1;
      go().then(() => { if (auto && seen) { countdown(); timer = setTimeout(tour, DWELL); } });
    } else if (seen && auto) { countdown(); timer = setTimeout(tour, DWELL); }
    else countdown();
  }, { threshold: 0.02 }).observe(root);

  // ---- a folder of the visitor's own ---------------------------------------------------------------------------
  function ownReport() {
    if (!own) return "";
    const { sel, read, outputs, ms, counts } = own;
    const langs = Object.entries(sel.byLang).sort((a, b) => b[1] - a[1]);
    const total = langs.reduce((a, [, n]) => a + n, 0) || 1;
    const passed = sel.passed.slice(0, 6).map(([d, n]) => `<code>${esc(d)}</code>${n ? ` (${fmt(n)})` : ""}`).join(", ");
    const more = sel.passed.length > 6 ? ` and ${sel.passed.length - 6} more` : "";
    const out = outputs.map((o) => `<button type="button" class="chip" data-save="${o.name}" title="sha256 ${o.sha256}">${o.name} <small>${kb(o.bytes)}</small></button>`).join(" ");
    const tile = (n, t) => `<div class="qb-tile"><b>${n}</b><span>${t}</span></div>`;
    return `<div class="qb-own-report">
  <div class="qb-tiles">${tile(fmt(read.files), `files read, ${kb(read.bytes)}`)}${tile(`${fmt(Math.round(ms.build))} ms`, "to build, in WebAssembly")}${tile(fmt(counts.functions), "functions")}${tile(fmt(counts.calls), "calls")}${tile(fmt(counts.triples), "triples")}</div>
  <div class="qb-langs" role="img" aria-label="${esc(langs.map(([l, n]) => `${l} ${n}`).join(", "))}">${langs.map(([l, n], i) => `<i class="ql${i % 6}" data-w="${((100 * n) / total).toFixed(2)}" title="${esc(l)}: ${fmt(n)}"></i>`).join("")}</div>
  <p class="qb-langk">${langs.map(([l, n], i) => `<span class="ql${i % 6}"><i></i>${esc(l)} ${fmt(n)}</span>`).join("")}</p>
  <p class="note"><b>${esc(own.project)}</b>, your folder: ${fmt(read.files)} files read (${langs.map(([l, n]) => `${l} ${fmt(n)}`).join(", ")}), ${kb(read.bytes)}, in ${Math.round(ms.read)} ms; built in ${fmt(Math.round(ms.build))} ms by ontosys's WebAssembly, here, and loaded once into a store in ${fmt(Math.round(ms.load))} ms, which answers every question that follows. ${fmt(counts.functions)} functions, ${fmt(counts.calls)} calls, ${fmt(counts.triples)} triples.</p>
  <details class="qb-how"><summary>How it was read, and what it means</summary>
  <p class="note">Read as <code>ontosys build</code> reads a repository: the files git does not ignore${own.rules ? `, by the ${fmt(own.rules)} rules of the folder's own <code>.gitignore</code>, <code>.ignore</code> and <code>.git/info/exclude</code>` : ""}, and of them the sources of its languages, Markdown, and the <code>go.mod</code>, <code>package.json</code> and <code>Cargo.toml</code> files that say what an import names.${ignoredText()}${sel.passed.length ? ` Passed over, as a build passes them over: ${passed}${more}.` : ""}${sel.other ? ` ${fmt(sel.other)} other file${sel.other === 1 ? " is" : "s are"} counted by name only, as not read.` : ""}</p>
  <p class="note">The project's name in every IRI is <code>${esc(own.project)}</code>, ${own.from === "none" ? "as nothing names one" : `from ${esc(own.from)}`}, as the command line chooses it. No commit is named, so the build records none. For a checkout, these are the bytes <code>ontosys build</code> writes there but for the two lines of <code>build.nt</code> that name the commit, unless your global git excludes leave out more than the folder's own rules do. Comments, documents and commit messages are read by the command line only, so the narrative questions find nothing here.</p>
  </details>
  <p class="note qb-save">The build, held in this tab gzipped (${kb(outputs.reduce((a, o) => a + o.gz, 0))} of ${kb(outputs.reduce((a, o) => a + o.bytes, 0))}): ${out}</p>
</div>`;
  }
  function ignoredText() {
    const { files: f, folders: d } = own.ignored || {};
    const part = [f ? `${fmt(f)} file${f === 1 ? "" : "s"}` : "", d ? `${fmt(d)} folder${d === 1 ? "" : "s"}` : ""].filter(Boolean).join(" and ");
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
    const paintLangs = () => { for (const i of files.querySelectorAll(".qb-langs [data-w]")) i.style.width = `${i.dataset.w}%`; };

    async function take(got) {
      if (busy) return;
      stop();
      const sel = select(got.found);
      for (const d of got.skipped || []) sel.passed.push([d, 0]);
      const project = got.project.name;
      if (!sel.sources) { tell(`No file of a language ontosys reads (Go, Rust, Python, TypeScript, JavaScript, C) in ${got.name || "what was dropped"}${sel.passed.length ? ", outside the folders a build passes over" : ""}.`); return; }
      if (sel.files.length > LIMITS.files || sel.bytes > LIMITS.bytes) {
        tell(`${fmt(sel.files.length)} files, ${(sel.bytes / 1048576).toFixed(1)} MB: more than this page builds (${fmt(LIMITS.files)} files, ${LIMITS.bytes / 1048576} MB). Choose a folder inside it, or use the command line.`);
        return;
      }
      busy = true; pick.disabled = true; ed.busy(true);
      box.classList.add("working");
      const t0 = performance.now();
      let stage = "read", tick = null;
      const clock = () => `${((performance.now() - t0) / 1000).toFixed(1)} s`;
      try {
        if (own) { await os.forget("tab:own").catch(() => {}); own = null; }
        tell(`Reading ${fmt(sel.files.length)} files of ${project}…`);
        pp.set({ own: true, from: `${fmt(sel.files.length)} files`, fetchMs: null, fetchHeld: false, storeMs: null, storeHeld: false, askMs: null, rows: null, busy: true });
        tick = setInterval(() => {
          if (stage === "build") tell(`Building ${fmt(sel.files.length)} files of ${project} in WebAssembly… ${clock()}`);
          else if (stage === "load") tell(`Loading the build of ${project} into a store, once… ${clock()}`);
        }, 100);
        const r = await os.own(sel.files, sel.named, { project }, {
          onProgress: (p) => {
            stage = p.stage;
            if (p.stage === "read") tell(`Reading ${fmt(p.files)} of ${fmt(p.of)} files of ${project}…`);
          },
        });
        clearInterval(tick);
        tell("Counting what the build holds…");
        const counts = await measure();
        own = { project, from: got.project.from, ignored: got.ignored, rules: got.rules, sel, read: r.read, outputs: r.outputs, ms: r.ms, memory: r.memory, counts };
        radio.disabled = false;
        forget.hidden = false;
        pick.textContent = "Another folder";
        ownSaid.textContent = `${project}: ${fmt(counts.functions)} functions, ${fmt(counts.triples)} triples, built in ${(r.ms.build / 1000).toFixed(1)} s`;
        setBuild("own");
        choose("growth");
        showBuild("own");
        paintLangs();
        pp.set({ storeMs: r.ms.load, storeHeld: false, busy: false });
        ed.busy(false);
        await go();
      } catch (e) {
        clearInterval(tick);
        tell(`ontosys refused ${project}: ${e.message}`);
        pp.set({ busy: false });
        if (!own) { radio.disabled = true; if (radio.checked) { setBuild(radios[0].value); showBuild(radios[0].value); } }
      } finally { busy = false; pick.disabled = false; ed.busy(false); box.classList.remove("working"); }
    }

    pick.addEventListener("click", () => input.click());
    input.addEventListener("change", () => {
      const list = [...input.files];
      input.value = "";
      if (!list.length || busy) return;
      tell(`Looking through ${fmt(list.length)} files…`);
      fromInput(list).then(take, (err) => tell(`Could not read the folder: ${err.message}`));
    });
    radio.addEventListener("change", () => { if (radio.checked) paintLangs(); });
    const letGo = (text) => {
      own = null;
      radio.disabled = true; forget.hidden = true; pick.textContent = "Choose a folder";
      ownSaid.textContent = text;
      if (radio.checked) { setBuild(radios[0].value); showBuild(radios[0].value); go(); }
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
      const { data: bytes } = await os.bytes("tab:own", b.dataset.save);
      save(`${own.project}-${b.dataset.save}`, bytes, "application/n-triples");
    });
  }
}
