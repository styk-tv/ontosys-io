// /query/: SPARQL over three real builds, in the visitor's browser. Each question is asked at build time of every build
// too, so the page knows which builds answer it and how many rows to expect.
import { ask, PREFIXES } from "../ask.mjs";
import { esc, fmt, mb, meta, page } from "../site.mjs";

export const PRESETS = [
  { id: "kinds", group: "What is in it", title: "Every kind of thing, counted", sparql: `SELECT ?kind (COUNT(?thing) AS ?n) WHERE {
  ?thing a ?kind
} GROUP BY ?kind ORDER BY DESC(?n)` },
  { id: "languages", group: "What is in it", title: "Files by language", sparql: `SELECT ?language (COUNT(?file) AS ?files) WHERE {
  ?file a co:File ; ex:language ?language
} GROUP BY ?language ORDER BY DESC(?files)` },
  { id: "members", group: "What is in it", title: "Record types and their members", sparql: `SELECT ?type ?member ?kind WHERE {
  ?t rdfs:label ?type .
  { ?t co:hasField ?m . BIND("field" AS ?kind) } UNION { ?t co:hasMethod ?m . BIND("method" AS ?kind) }
  ?m rdfs:label ?member
} ORDER BY ?type ?kind ?member` },
  { id: "calls", group: "Calls", title: "Who calls whom, drawn", sparql: `CONSTRUCT { ?a code:calls ?b } WHERE {
  ?a a code:AnalysedFunction ; code:calls ?b .
  ?b a code:AnalysedFunction
}` },
  { id: "fanin", group: "Calls", title: "The most called functions", sparql: `SELECT ?function ?callers ?calls WHERE {
  ?function code:fanIn ?callers ; code:fanOut ?calls
} ORDER BY DESC(?callers) LIMIT 20` },
  { id: "ambiguous", group: "Calls", title: "Calls the source does not settle", sparql: `SELECT ?call (COUNT(?candidate) AS ?candidates) (GROUP_CONCAT(?name; separator=", ") AS ?could_be) WHERE {
  ?call code:candidates ?candidate . ?candidate rdfs:label ?name
} GROUP BY ?call ORDER BY DESC(?candidates) LIMIT 25` },
  { id: "cycles", group: "Calls", title: "Cycles of calls", sparql: `SELECT ?cycle (GROUP_CONCAT(?name; separator=" → ") AS ?functions) WHERE {
  ?f code:inCallCycle ?cycle ; rdfs:label ?name
} GROUP BY ?cycle` },
  { id: "complex", group: "Complexity", title: "The most complex functions", sparql: `SELECT ?function ?cognitive ?cyclomatic ?nesting WHERE {
  ?function code:cognitive ?cognitive ; code:cyclomatic ?cyclomatic ; code:maxNesting ?nesting
} ORDER BY DESC(?cognitive) LIMIT 20` },
  { id: "depth", group: "Growth", title: "Loops through calls, deepest first", sparql: `SELECT ?function ?loops ?nested ?through_calls WHERE {
  ?function code:loopCount ?loops ; code:maxLoopNesting ?nested ; code:transitiveLoopDepth ?through_calls
} ORDER BY DESC(?through_calls) DESC(?loops) LIMIT 20` },
  { id: "growth", group: "Growth", title: "Growth at worst, counted", sparql: `SELECT ?upper (COUNT(?e) AS ?functions) WHERE {
  ?e a code:GrowthEstimate ; code:upperClass ?upper
} GROUP BY ?upper ORDER BY DESC(?functions)` },
  { id: "estimates", group: "Growth", title: "Each estimate and what it assumes", sparql: `SELECT ?function ?lower ?upper (GROUP_CONCAT(?why; separator=" · ") AS ?because) WHERE {
  ?e code:estimates ?function ; code:lowerClass ?lower ; code:upperClass ?upper .
  OPTIONAL { ?e code:assumptionText ?why }
} GROUP BY ?function ?lower ?upper ORDER BY DESC(?upper) LIMIT 30` },
  { id: "blockers", group: "Growth", title: "What stops a bound", sparql: `SELECT ?reason (COUNT(?b) AS ?times) WHERE {
  ?b a code:Blocker ; code:reason ?reason
} GROUP BY ?reason ORDER BY DESC(?times)` },
  { id: "findings", group: "Growth", title: "Patterns that cost: the findings", sparql: `SELECT ?function ?kind ?line ?evidence WHERE {
  ?x a code:Finding ; code:findingKind ?kind ; code:inFunction ?function ;
     code:startLine ?line ; code:evidenceText ?evidence
} ORDER BY ?kind ?function` },
  { id: "written", group: "Narratives", title: "Where each function is written about", sparql: `SELECT ?function ?section ?words WHERE {
  ?m code:mentions ?function ; code:mentionIn ?s ; code:text ?words .
  ?s code:heading ?section
} ORDER BY ?function` },
  { id: "commits", group: "Narratives", title: "Commits and the files they touched", sparql: `SELECT ?subject ?at ?file WHERE {
  ?c a code:Commit ; code:subject ?subject ; code:committedAt ?at ; code:touched ?file
} ORDER BY DESC(?at)` },
  { id: "build", group: "The build", title: "What the build says about itself", sparql: `SELECT ?property ?value WHERE {
  ?b a code:Build ; ?property ?value
} ORDER BY ?property` },
];

export default function query(ctx) {
  const counts = {};
  for (const p of PRESETS) {
    counts[p.id] = {};
    for (const b of ctx.builds) {
      try { const r = ask(b.id, PREFIXES + p.sparql, 2000); counts[p.id][b.id] = r.kind === "ask" ? 1 : r.rows.length; } catch { counts[p.id][b.id] = -1; }
    }
  }
  // the build each question opens on: the one that shows it best, among those that answer it
  const PREFER = { languages: "members", members: "members", written: "shop", commits: "shop", build: "shop" };
  const best = Object.fromEntries(PRESETS.map((p) => {
    const ok = ctx.builds.filter((b) => counts[p.id][b.id] > 0).map((b) => b.id);
    const want = PREFER[p.id] || "complexity";
    return [p.id, ok.includes(want) ? want : ok[0] || "shop"];
  }));
  ctx.gen("query", { prefixes: PREFIXES, presets: PRESETS.map((p) => ({ ...p, sparql: PREFIXES + p.sparql, rows: counts[p.id], best: best[p.id] })), builds: ctx.builds.map(({ sources, ...b }) => b) });
  const groups = [...new Set(PRESETS.map((p) => p.group))];
  const body = `
<header class="page-head">
  <p class="kicker">ontosys ${esc(ctx.pin.version)} · SPARQL 1.1 · WebAssembly in a Web Worker</p>
  <h1>Ask it in SPARQL</h1>
  <p class="lede">Three real builds, made by ontosys's command line at ${esc(ctx.pin.tag)}, and the npm package's WebAssembly to ask them, here in a Web Worker. Or a folder of your own, built by that WebAssembly in this tab. Choose a build and a question, or write your own: the answer comes back as a table and as a drawing. Nothing leaves your browser.</p>
  <p class="wasm">WebAssembly: loads when the first question is asked</p>
</header>
<section class="qb" id="qb" aria-label="The workbench">
  <div class="qb-side">
    <h2 class="qb-h">Build</h2>
    <div class="qb-builds" role="radiogroup" aria-label="Build">
      ${ctx.builds.map((b, i) => `<label class="qb-build"><input type="radio" name="build" value="${b.id}"${i === 0 ? " checked" : ""}><span><b>${esc(b.title)}</b><small>${fmt(b.triples)} triples · ${fmt(b.functions)} function${b.functions === 1 ? "" : "s"} · ${mb(b.files.reduce((a, f) => a + f.gz, 0))} to fetch</small><span class="qb-about">${esc(b.about)}</span></span></label>`).join("")}
      <div class="qb-own" id="qb-own">
        <label class="qb-build"><input type="radio" name="build" value="own" disabled><span><b>Your folder</b><small id="qb-own-said">Built here, in this tab, from your disk</small></span></label>
        <div class="qb-own-do">
          <button type="button" class="btn small" id="qb-pick">Choose a folder</button>
          <button type="button" class="btn small ghost" id="qb-forget" hidden>Forget it</button>
          <input type="file" id="qb-dir" webkitdirectory multiple hidden>
        </div>
        <p class="qb-own-note">Or drop one on the workbench. The files go from your disk to this tab's Worker and no further: this page may connect to ontosys.io only, and sends them nowhere. If your browser asks whether to upload them, it means handing them to this page. The build is held in memory until you forget it or close the tab.</p>
      </div>
    </div>
    <h2 class="qb-h">Questions</h2>
    <nav class="qb-presets" aria-label="Questions">
      ${groups.map((g) => `<p class="qb-g">${esc(g)}</p>${PRESETS.filter((p) => p.group === g).map((p) => `<button type="button" class="qb-p" data-p="${p.id}">${esc(p.title)}</button>`).join("")}`).join("")}
    </nav>
  </div>
  <div class="qb-main">
    <textarea class="sparql" id="qb-sparql" spellcheck="false" aria-label="SPARQL"></textarea>
    <div class="run-row">
      <button type="button" class="btn small" id="qb-run">Run <kbd>⌘↵</kbd></button>
      <label>Rows at most <select id="qb-limit"><option>100</option><option selected>500</option><option>2000</option><option value="0">all</option></select></label>
      <span id="qb-said" role="status" class="qb-said">The questions take turns by themselves until you choose one.</span>
    </div>
    <div class="qb-tabs" role="tablist" aria-label="How the answer is shown">
      <button type="button" class="chip" role="tab" data-view="draw" aria-pressed="true">Drawn</button>
      <button type="button" class="chip" role="tab" data-view="table" aria-pressed="false">Table</button>
      <button type="button" class="chip" role="tab" data-view="json" aria-pressed="false">JSON</button>
      <span class="grow"></span>
      <button type="button" class="chip" id="qb-csv">CSV</button>
      <button type="button" class="chip" id="qb-dl">JSON file</button>
    </div>
    <div class="answer qb-answer" id="qb-answer" aria-live="polite"><p class="empty">The answer appears here.</p></div>
    <div class="qb-files" id="qb-files"></div>
  </div>
</section>
<section class="sec">
  <h2>The same, anywhere</h2>
  <div class="cols2">
    <div><p>At the command line, over the build in <code>.ontosys/data/</code>:</p><pre><code>ontosys query --format json "SELECT ?f ?depth WHERE {
  ?f &lt;https://ontosys.io/ns/code#transitiveLoopDepth&gt; ?depth
} ORDER BY DESC(?depth) LIMIT 10"</code></pre></div>
    <div><p>In JavaScript, browsers and Node, with the same answer (the release checks it by SHA-256):</p><pre><code>import { query } from "ontosys";
const r = query({ "graph.nt": graph, "complexity.nt": complexity }, sparql);</code></pre></div>
  </div>
  <p class="note">Prefixes on this page: <code>code:</code> <a href="/ns/code/">https://ontosys.io/ns/code#</a>, <code>co:</code> CodeOntology, <code>ex:</code> the structure vocabulary (<a href="/ns/structure/">http://example.org/code/</a>), <code>rdfs:</code>. Every vocabulary term in an answer links to its entry.</p>
</section>`;
  return [{
    path: "query/index.html", priority: 0.9,
    llms: { title: "Ask it in SPARQL", about: "A SPARQL workbench over three real ontosys builds, or a folder of the visitor's own built in the tab, answered in the browser by the npm package's WebAssembly." },
    html: page({ section: "query", head: meta({ title: "Ask ontosys in SPARQL, in your browser", description: "SPARQL 1.1 over three real ontosys builds, or a folder of your own built in your browser, answered by ontosys's WebAssembly in a Web Worker: calls, complexity, growth estimates and findings, as a table and as a drawing.", path: "/query/" }), scripts: ["/src/query/query.js"], body }),
  }];
}
