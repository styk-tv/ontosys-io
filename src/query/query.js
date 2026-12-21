// /query/: the workbench. A build, a question, and the answer from ontosys's WebAssembly in the Worker, drawn and
// tabled. Until the visitor touches it, it asks its own questions in turn.
import "./query.css";
import { os, builds } from "../os/client.js";
import { renderAnswer } from "../os/answer.js";
import { draw } from "./draw.js";
import { reducedMotion } from "../site/scene.js";
import data from "../data/gen/query.json";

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

  function showFiles(id, loaded) {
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
    said.textContent = `asking the ${builds[id].title} build…`;
    try {
      const [loaded, r] = await Promise.all([os.load(id), os.ask(id, ta.value, { limit: Number(limit.value) || undefined })]);
      last = r;
      showFiles(id, loaded);
      const rows = r.answer.rows ? r.answer.rows.length : 1;
      said.textContent = `${rows} row${rows === 1 ? "" : "s"} in ${r.ms < 1 ? "<1" : Math.round(r.ms)} ms · ${(r.memory / 1048576).toFixed(1)} MiB of wasm memory`;
      render();
    } catch (e) {
      out.innerHTML = `<p class="err"></p>`;
      out.firstChild.textContent = e.message;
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
  root.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => { stop(); const p = P[b.dataset.p]; choose(p.id, p.rows[build()] > 0 ? build() : p.best); go(); }));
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
  // a question in the address (#q=<preset>&b=<build>) opens on it
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get("q") && P[h.get("q")]) { auto = false; choose(h.get("q"), h.get("b") || P[h.get("q")].best); }
  else choose("kinds", "complexity");
  showFiles(build());
  const io = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (seen && !last) { if (auto) tour(); else go(); }
    else if (seen && auto && !timer) timer = setTimeout(tour, 9000);
    else if (!seen) { clearTimeout(timer); timer = null; }
  }, { threshold: 0.2 });
  io.observe(root);
}
