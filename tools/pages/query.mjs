// /query/: SPARQL over three real builds, in the visitor's browser. Each question is asked at build time of every build
// too, so the page knows which builds answer it and how many rows to expect.
import { ask, PREFIXES } from "../ask.mjs";
import { esc, fmt, mb, meta, page } from "../site.mjs";
import { editorHtml } from "../../src/site/sqhtml.js";
import { highlight } from "../highlight.mjs";

const ICON = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const GROUPS = [
  { id: "what", title: "What is in it", icon: ICON('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><path d="M16.5 13.5v6M13.5 16.5h6"/>') },
  { id: "calls", title: "Calls", icon: ICON('<path d="M5.5 4.5l3 1.7v3.6l-3 1.7-3-1.7V6.2zM12 10.5l3 1.7v3.6l-3 1.7-3-1.7v-3.6zM18.5 4.5l3 1.7v3.6l-3 1.7-3-1.7V6.2z"/><path d="M7.8 11.2l1.5 1M16.2 11.2l-1.5 1"/>') },
  { id: "complexity", title: "Complexity", icon: ICON('<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="8" r="2"/><path d="M6 7v10M18 10c0 4-5 3-10.5 7.5"/>') },
  { id: "growth", title: "Growth", icon: ICON('<path d="M3 20h18M3 20V4"/><path d="M5 18c6 0 10-3 14-13"/><circle cx="19" cy="5" r="1.6"/>') },
  { id: "narratives", title: "Narratives", icon: ICON('<path d="M5 3h9l5 5v13H5z"/><path d="M14 3v5h5M8 12h8M8 15.5h8M8 19h5"/>') },
  { id: "build", title: "The build", icon: ICON('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>') },
];

export const PRESETS = [
  { id: "kinds", group: "what", title: "Every kind of thing, counted", sparql: `SELECT ?kind (COUNT(?thing) AS ?n) WHERE {
  ?thing a ?kind
}
GROUP BY ?kind
ORDER BY DESC(?n)` },
  { id: "languages", group: "what", title: "Files by language", sparql: `SELECT ?language (COUNT(?file) AS ?files) WHERE {
  ?file a co:File ; ex:language ?language
}
GROUP BY ?language
ORDER BY DESC(?files)` },
  { id: "members", group: "what", title: "Record types and their members", sparql: `SELECT ?type ?member ?kind WHERE {
  ?t rdfs:label ?type .
  { ?t co:hasField ?m . BIND("field" AS ?kind) }
  UNION
  { ?t co:hasMethod ?m . BIND("method" AS ?kind) }
  ?m rdfs:label ?member
}
ORDER BY ?type ?kind ?member` },
  { id: "calls", group: "calls", title: "Who calls whom", sparql: `CONSTRUCT { ?a code:calls ?b } WHERE {
  ?a a code:AnalysedFunction ; code:calls ?b .
  ?b a code:AnalysedFunction
}` },
  { id: "reach", group: "calls", title: "What reaches found_target, and how", sparql: `SELECT DISTINCT ?caller ?next WHERE {
  ?t rdfs:label "found_target" .
  ?c code:calls+ ?t .
  ?c code:calls ?n . ?n code:calls* ?t .
  ?c rdfs:label ?caller . ?n rdfs:label ?next
}` },
  { id: "fanin", group: "calls", title: "The most called functions", sparql: `SELECT ?function ?callers ?calls WHERE {
  ?function code:fanIn ?callers ; code:fanOut ?calls
}
ORDER BY DESC(?callers)
LIMIT 20` },
  { id: "ambiguous", group: "calls", title: "Calls the source does not settle", sparql: `SELECT ?call (COUNT(?candidate) AS ?candidates)
       (GROUP_CONCAT(?name; separator=", ") AS ?could_be)
WHERE {
  ?call code:candidates ?candidate .
  ?candidate rdfs:label ?name
}
GROUP BY ?call
ORDER BY DESC(?candidates)
LIMIT 25` },
  { id: "cycles", group: "calls", title: "Cycles of calls", sparql: `SELECT ?cycle
       (GROUP_CONCAT(?name; separator=" → ") AS ?functions)
WHERE {
  ?f code:inCallCycle ?cycle ; rdfs:label ?name
}
GROUP BY ?cycle` },
  { id: "complex", group: "complexity", title: "The most complex functions", sparql: `SELECT ?function ?cognitive ?cyclomatic ?nesting WHERE {
  ?function code:cognitive ?cognitive ;
            code:cyclomatic ?cyclomatic ;
            code:maxNesting ?nesting
}
ORDER BY DESC(?cognitive)
LIMIT 20` },
  { id: "depth", group: "growth", title: "Loops through calls, deepest first", sparql: `SELECT ?function ?loops ?nested ?through_calls WHERE {
  ?function code:loopCount ?loops ;
            code:maxLoopNesting ?nested ;
            code:transitiveLoopDepth ?through_calls
}
ORDER BY DESC(?through_calls) DESC(?loops)
LIMIT 20` },
  { id: "growth", group: "growth", title: "Growth at worst, counted", sparql: `SELECT ?upper (COUNT(?e) AS ?functions) WHERE {
  ?e a code:GrowthEstimate ; code:upperClass ?upper
}
GROUP BY ?upper
ORDER BY DESC(?functions)` },
  { id: "estimates", group: "growth", title: "Each estimate and what it assumes", sparql: `SELECT ?function ?lower ?upper
       (GROUP_CONCAT(?why; separator=" · ") AS ?because)
WHERE {
  ?e code:estimates ?function ;
     code:lowerClass ?lower ; code:upperClass ?upper .
  OPTIONAL { ?e code:assumptionText ?why }
}
GROUP BY ?function ?lower ?upper
ORDER BY DESC(?upper)
LIMIT 30` },
  { id: "quadratic", group: "growth", title: "Is anything quadratic at worst?", sparql: `ASK {
  ?e a code:GrowthEstimate ; code:upperClass code:ON2
}` },
  { id: "blockers", group: "growth", title: "What stops a bound", sparql: `SELECT ?reason (COUNT(?b) AS ?times) WHERE {
  ?b a code:Blocker ; code:reason ?reason
}
GROUP BY ?reason
ORDER BY DESC(?times)` },
  { id: "findings", group: "growth", title: "Patterns that cost: the findings", sparql: `SELECT ?function ?kind ?line ?evidence WHERE {
  ?x a code:Finding ; code:findingKind ?kind ;
     code:inFunction ?function ; code:startLine ?line ;
     code:evidenceText ?evidence
}
ORDER BY ?kind ?function` },
  { id: "written", group: "narratives", title: "Where each function is written about", sparql: `SELECT ?function ?section ?words WHERE {
  ?m code:mentions ?function ; code:mentionIn ?s ;
     code:text ?words .
  ?s code:heading ?section
}
ORDER BY ?function` },
  { id: "commits", group: "narratives", title: "Commits and the files they touched", sparql: `SELECT ?subject ?at ?file WHERE {
  ?c a code:Commit ; code:subject ?subject ;
     code:committedAt ?at ; code:touched ?file
}
ORDER BY DESC(?at)` },
  { id: "build", group: "build", title: "What the build says about itself", sparql: `SELECT ?property ?value WHERE {
  ?b a code:Build ; ?property ?value
}
ORDER BY ?property` },
];

// how each build is pictured on its card
export const BICON = {
  shop: ICON('<path d="M5 8h14l-1.2 11.2a1.5 1.5 0 0 1-1.5 1.3H7.7a1.5 1.5 0 0 1-1.5-1.3z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>'),
  members: ICON('<circle cx="6" cy="7" r="2.2"/><circle cx="12" cy="5" r="2.2"/><circle cx="18" cy="7" r="2.2"/><circle cx="8.5" cy="15" r="2.2"/><circle cx="15.5" cy="15" r="2.2"/><path d="M4 21h16"/>'),
  complexity: ICON('<path d="M3 20h18M3 20V4"/><path d="M5 18c6 0 10-3 14-13"/><circle cx="19" cy="5" r="1.6"/>'),
  own: ICON('<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2h8.5A1.5 1.5 0 0 1 21 9.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/><path d="M12 11.5v5M9.5 14h5"/>'),
};

// the same question, at the command line and from the packages: written here for the first question, and by the page
// for whichever is on the workbench
export function anywhere(full) {
  const sh = full.replace(/'/g, `'\\''`);
  return {
    cli: `# at the top of a git repository, after ontosys build\nontosys query --format json '${sh}'`,
    js: `import { load } from "ontosys";\n\nconst built = load({ "graph.nt": graph, "complexity.nt": complexity });\nconst r = built.query(\`${full.replace(/`/g, "\\`").replace(/\$\{/g, "\\${")}\`);`,
    py: `import ontosys\n\nbuilt = ontosys.load({"graph.nt": graph, "complexity.nt": complexity})\nr = built.query("""${full.replace(/"""/g, '\\"\\"\\"')}""")`,
  };
}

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
  ctx.gen("query", {
    prefixes: PREFIXES,
    presets: PRESETS.map((p) => ({ ...p, body: p.sparql, sparql: PREFIXES + p.sparql, rows: counts[p.id], best: best[p.id] })),
    builds: ctx.builds.map(({ sources, ...b }) => b),
  });
  const first = PRESETS.find((p) => p.id === "depth");
  const firstBuild = ctx.builds.find((b) => b.id === best.depth);
  const maxTriples = Math.max(...ctx.builds.map((b) => b.triples));
  const meter = (n) => Math.max(6, Math.round((100 * Math.log10(Math.max(10, n))) / Math.log10(maxTriples)));
  const ANY = anywhere(PREFIXES + first.sparql);
  const USE = [
    { id: "cli", title: "Command line", sub: "over .ontosys/data/", lang: "shell", hl: "sh" },
    { id: "js", title: "JavaScript", sub: "browsers and Node", lang: "javascript", hl: "js" },
    { id: "py", title: "Python", sub: "3.11 and later", lang: "python", hl: "py" },
  ];
  const body = `
<header class="page-head">
  <p class="kicker">ontosys ${esc(ctx.pin.version)} · SPARQL 1.1 · WebAssembly in a Web Worker</p>
  <h1>Ask it in SPARQL</h1>
  <p class="lede">Three real builds, made by ontosys's command line at ${esc(ctx.pin.tag)}, or a folder of your own, built here. The npm package's WebAssembly answers, in a Web Worker in this tab, and the answer is drawn by its shape. Nothing leaves your browser.</p>
</header>
<figure class="qpipe" id="qpipe" aria-labelledby="qpipe-cap">
  <div class="qpipe-svg" id="qpipe-svg"></div>
  <figcaption id="qpipe-cap"><span class="wasm">WebAssembly: loads when the first question is asked</span></figcaption>
</figure>
<section class="qb" id="qb" aria-label="The workbench">
  <div class="qb-builds" role="radiogroup" aria-label="Build">
    ${ctx.builds.map((b) => `<label class="qb-build b-${b.id}"><input class="sr-only" type="radio" name="build" value="${b.id}"${b.id === firstBuild.id ? " checked" : ""}><span class="qb-bi">${BICON[b.id] || BICON.complexity}</span><span class="qb-bt"><b>${esc(b.title)}</b><small>${fmt(b.triples)} triples · ${fmt(b.functions)} function${b.functions === 1 ? "" : "s"}</small><i class="qb-meter" data-m="${meter(b.triples)}" aria-hidden="true"><i></i></i><small class="qb-kb">${mb(b.files.reduce((a, f) => a + f.gz, 0))} to fetch</small></span></label>`).join("")}
    <div class="qb-build qb-own" id="qb-own">
      <label class="qb-own-pick"><input class="sr-only" type="radio" name="build" value="own" disabled><span class="qb-bi">${BICON.own}</span><span class="qb-bt"><b>Your folder</b><small id="qb-own-said">Built here, in this tab, from your disk</small></span></label>
      <div class="qb-own-do">
        <button type="button" class="btn small" id="qb-pick">Choose a folder</button>
        <button type="button" class="btn small ghost" id="qb-forget" hidden>Forget it</button>
        <input type="file" id="qb-dir" webkitdirectory multiple hidden>
      </div>
    </div>
  </div>
  <div class="qb-aboutrow">
    <p class="qb-about" id="qb-about">${esc(firstBuild.about)}</p>
    <details class="qb-where"><summary>Your folder: where its files go</summary><p class="qb-own-note">Choose a folder, or drop one anywhere on the workbench. The files go from your disk to this tab's Worker and no further: this page may connect to ontosys.io only, and sends them nowhere. If your browser asks whether to upload them, it means handing them to this page. The build is held in memory until you forget it or close the tab.</p></details>
  </div>
  <div class="qb-body">
    <nav class="qb-rail" aria-label="Questions" data-wheel="own">
      ${GROUPS.map((g) => `<div class="qb-grp g-${g.id}"><p class="qb-g">${g.icon}${esc(g.title)}</p>${PRESETS.filter((p) => p.group === g.id).map((p) => `<button type="button" class="qb-p" data-p="${p.id}"${p.id === first.id ? ' aria-current="true"' : ""}><span>${esc(p.title)}</span><i class="qb-n" data-n="${p.id}">${counts[p.id][firstBuild.id] > 0 ? fmt(counts[p.id][firstBuild.id]) : "–"}</i><i class="qb-time" aria-hidden="true"></i></button>`).join("")}</div>`).join("")}
    </nav>
    <div class="qb-main">
      ${editorHtml({ id: "qb-ed", body: first.sparql, prefixes: PREFIXES, on: `on <b id="qb-on">${esc(firstBuild.title)}</b>` })}
      <div class="qb-runbar">
        <span class="qb-said" id="qb-said" role="status">The questions take turns by themselves until you choose one.</span>
        <span class="qb-limit"><span id="qb-limit-l">Rows at most</span> <span class="seg" role="radiogroup" aria-labelledby="qb-limit-l" id="qb-limit">${[["100", "100"], ["500", "500"], ["2000", "2,000"], ["0", "all"]].map(([v, t]) => `<button type="button" role="radio" data-l="${v}" aria-checked="${v === "500"}" aria-selected="${v === "500"}">${t}</button>`).join("")}</span></span>
      </div>
      <div class="qb-ans">
        <div class="qb-ans-bar"><div class="seg" role="tablist" aria-label="How to show the answer" id="qb-views"></div><span class="grow"></span><button type="button" class="chip" id="qb-csv">CSV</button><button type="button" class="chip" id="qb-dl">JSON file</button></div>
        <div class="qb-fig" id="qb-answer" aria-live="polite"><p class="empty">The answer appears here, drawn.</p></div>
        <div class="pn-chips qb-chips" id="qb-chips"></div>
      </div>
      <div class="qb-files" id="qb-files"></div>
    </div>
  </div>
</section>
<section class="sec" id="anywhere" aria-labelledby="anywhere-h">
  <h2 id="anywhere-h">The same question, anywhere</h2>
  <p>The question on the workbench, as you would ask it of your own repository: at the command line, over the build <code>ontosys build</code> writes to <code>.ontosys/data/</code>, or from JavaScript or Python with the package's own WebAssembly, the same bytes as the command line's. It follows the workbench as you change it.</p>
  <div class="use" id="any">
    <div class="use-tabs" role="tablist" aria-label="Where to ask it" hidden>
      ${USE.map((u, i) => `<button type="button" role="tab" class="use-tab u-${u.id}" id="any-t-${u.id}" aria-controls="any-${u.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}"><svg viewBox="0 0 24 24" aria-hidden="true">${{ cli: '<rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M7 10l3 2.5L7 15M12.5 15.5H17"/>', js: '<path d="M8.5 5C6 5 6 7 6 9s-1.5 3-2.5 3C4.5 12 6 13 6 15s0 4 2.5 4M15.5 5C18 5 18 7 18 9s1.5 3 2.5 3c-1 0-2.5 1-2.5 3s0 4-2.5 4"/>', py: '<path d="M12 3c-4 0-4 1.6-4 3v2h4.5M12 21c4 0 4-1.6 4-3v-2h-4.5"/><path d="M8 8H5.5C4 8 3 9.5 3 12s1 4 2.5 4H8v-2.5c0-1.4 1-2.5 2.5-2.5h3c1.4 0 2.5-1 2.5-2.5V6c0-1.4-1.6-3-4-3"/><path d="M16 16h2.5c1.5 0 2.5-1.5 2.5-4s-1-4-2.5-4H16"/>' }[u.id]}</svg><span>${u.title}<small>${u.sub}</small></span></button>`).join("")}
    </div>
    ${USE.map((u) => `<div class="use-panel u-${u.id}" role="tabpanel" id="any-${u.id}" aria-labelledby="any-t-${u.id}">
      <h3 class="use-h">${u.title} <small>${u.sub}</small></h3>
      <div class="use-win"><div class="use-bar"><span class="use-lang">${u.lang}</span><button type="button" class="use-copy" data-copy="any-code-${u.id}" hidden>Copy</button></div>
      <pre class="use-code" id="any-code-${u.id}" data-hl="${u.hl}"><code>${highlight(ANY[u.id], u.hl)}</code></pre></div>
    </div>`).join("")}
  </div>
  <p class="note">Prefixes on this page: <code>code:</code> <a href="/ns/code/">https://ontosys.io/ns/code#</a>, <code>co:</code> CodeOntology, <code>ex:</code> the structure vocabulary (<a href="/ns/structure/">http://example.org/code/</a>), <code>rdfs:</code>. The workbench declares them for you; Copy, and each of these, gives the whole question. Every vocabulary term in an answer links to its entry.</p>
</section>`;
  return [{
    path: "query/index.html", priority: 0.9,
    llms: { title: "Ask it in SPARQL", about: "A SPARQL workbench over three real ontosys builds, or a folder of the visitor's own built in the tab, answered in the browser by the npm package's WebAssembly and drawn by the shape of the answer." },
    html: page({ section: "query", head: meta({ title: "Ask ontosys in SPARQL, in your browser", description: "SPARQL 1.1 over three real ontosys builds, or a folder of your own built in your browser, answered by ontosys's WebAssembly in a Web Worker: calls, complexity, growth and findings, drawn by the shape of the answer.", path: "/query/" }), scripts: ["/src/query/query.js"], body }),
  }];
}
