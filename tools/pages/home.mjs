// The home page, and what its figures show: each answer asked at build time of the shop build through the npm
// package, so the browser can ask again as the figure plays and compare (src/home/read.js).
import { ask, PREFIXES, builds } from "../ask.mjs";
import { esc, fmt, mb, meta, page, PIN, SITE, GROWTH } from "../site.mjs";
import { highlight } from "../highlight.mjs";
import { editorHtml } from "../../src/site/sqhtml.js";

const Q = {
  file: `SELECT ?file ?language WHERE { ?f a co:File ; rdfs:label ?file ; ex:language ?language }`,
  functions: `SELECT ?function ?from ?to WHERE {
  ?f a co:Function ; rdfs:label ?function ; ex:startLine ?from ; ex:endLine ?to
} ORDER BY ?from`,
  loops: `SELECT ?function ?line ?bound ?over WHERE {
  ?loop a code:Loop ; code:inFunction ?f ; code:startLine ?line ;
        code:boundClass ?bound ; code:boundExpression ?over .
  ?f rdfs:label ?function
} ORDER BY ?line`,
  calls: `SELECT ?caller ?callee WHERE {
  ?a code:calls ?b . ?a rdfs:label ?caller . ?b rdfs:label ?callee
} ORDER BY ?caller ?callee`,
  depth: `SELECT ?function ?loops ?nested ?throughCalls WHERE {
  ?f a code:AnalysedFunction ; rdfs:label ?function ; code:loopCount ?loops ;
     code:maxLoopNesting ?nested ; code:transitiveLoopDepth ?throughCalls
} ORDER BY ?throughCalls ?function`,
  growth: `SELECT ?function ?lower ?upper
       (GROUP_CONCAT(?why; separator=" · ") AS ?because)
WHERE {
  ?e code:estimates ?f ;
     code:lowerClass ?lower ; code:upperClass ?upper .
  ?f rdfs:label ?function
  OPTIONAL { ?e code:assumptionText ?why }
}
GROUP BY ?function ?lower ?upper
ORDER BY ?upper ?function`,
  written: `SELECT ?function ?section ?words WHERE {
  ?m code:mentions ?f ; code:mentionIn ?s ;
     code:text ?words .
  ?s code:heading ?section .
  ?f rdfs:label ?function
} ORDER BY ?function`,
  reach: `SELECT ?caller ?next WHERE {
  ?c code:calls+ ?t . ?t rdfs:label "contains" .
  ?c code:calls ?n . ?n code:calls* ?t .
  ?c rdfs:label ?caller . ?n rdfs:label ?next
} ORDER BY ?caller`,
  callers: `SELECT ?caller WHERE {
  ?c code:calls+ ?t . ?t rdfs:label "contains" . ?c rdfs:label ?caller
} ORDER BY ?caller`,
};

// the three questions the home page asks by itself, one after another
export const QUESTIONS = [
  { id: "growth", title: "How does each function's work grow?", hint: "a class on every path, one at worst, and what each rests on", sparql: Q.growth,
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20h18M3 20V4"/><path d="M5 18c6 0 10-3 14-13"/><circle cx="19" cy="5" r="1.6"/></svg>' },
  { id: "callers", title: "What reaches contains, through any number of calls?", hint: "code:calls+ for any number of steps, and the step each caller takes next", sparql: Q.reach,
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 4.5l3 1.7v3.6l-3 1.7-3-1.7V6.2zM12 10.5l3 1.7v3.6l-3 1.7-3-1.7v-3.6zM18.5 4.5l3 1.7v3.6l-3 1.7-3-1.7V6.2z"/><path d="M7.8 11.2l1.5 1M16.2 11.2l-1.5 1"/></svg>' },
  { id: "written", title: "Where is each function written about?", hint: "the README's sections that name a function, and their words", sparql: Q.written,
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h9l5 5v13H5z"/><path d="M14 3v5h5M8 12h8M8 15.5h8M8 19h5"/></svg>' },
];

const short = (a) => JSON.parse(JSON.stringify(a)); // answers are already JSON

export function homeData() {
  const steps = [
    { id: "file", q: Q.file, cap: "<b>A file.</b> ontosys reads <code>orders.py</code> with Python's own grammar (tree-sitter), not with patterns: what it writes is what the parser found." },
    { id: "functions", q: Q.functions, cap: "<b>Three functions,</b> each with its lines, its parameters and a hash of its definition, so two builds can be compared function by function." },
    { id: "loops", q: Q.loops, cap: "<b>Two loops,</b> and what bounds each: <code>contains</code> runs at most once per item of <code>items</code>; <code>common</code> once per item of <code>a</code>." },
    { id: "calls", q: Q.calls, cap: "<b>The calls,</b> each resolved to the function it reaches. <code>common</code> calls <code>contains</code> from inside its loop; <code>found.append</code> leaves the repository, and its cost comes from a catalog of 350 standard-library operations." },
    { id: "depth", q: Q.depth, cap: "<b>Loops through calls.</b> <code>common</code> has one loop and nothing nested in it, but that loop calls <code>contains</code>, which loops too: through the call, its loops run two deep. A syntax tree cannot say this; the graph does." },
    { id: "growth", q: Q.growth, cap: "<b>How the work grows,</b> on every path (lower) and at worst (upper), with the assumptions the estimate rests on. When something in the body is unknown, no bound is stated." },
    { id: "written", q: Q.written, cap: "<b>Where it is written about.</b> With <code>--narratives</code>, the README's section that names <code>orders.contains</code>, <code>orders.common</code> and <code>orders.restock</code> links to each, because exactly one function in scope has each name." },
    { id: "callers", q: Q.callers, cap: "<b>Then ask.</b> <code>?c code:calls+ ?contains</code> follows calls any number of steps: <code>common</code> calls it directly, <code>restock</code> through <code>common</code>. Your browser just asked it." },
  ];
  for (const s of steps) { s.sparql = PREFIXES + s.q; s.answer = short(ask("shop", s.sparql)); delete s.q; }
  const shop = builds.find((b) => b.id === "shop");
  const questions = QUESTIONS.map(({ icon, ...q }) => ({ ...q, body: q.sparql, sparql: PREFIXES + q.sparql, answer: ask("shop", PREFIXES + q.sparql) }));
  return { source: shop.sources.find((s) => s.path === "orders.py").text, readme: shop.sources.find((s) => s.path === "README.md").text, steps, questions };
}

export default function home({ self, vocab, pin, catalog }) {
  const acc = pin.accuracy;
  const edges = acc.reduce((a, r) => a + r.edges, 0);
  const dis = acc.reduce((a, r) => a + (parseInt(r.disagreements, 10) || 0), 0);
  const growthMax = Math.max(...Object.values(self.growth.upper), 1);
  const terms = vocab.terms.length;
  const shop = builds.find((b) => b.id === "shop");
  const blockerWords = {
    IndirectCall: "a call through a value: a function passed in, a method on a trait object, a callback",
    BlockedCallee: "a call to a function whose own bound is not stated",
    AmbiguousCall: "a call the source does not settle: the graph lists the candidates instead of guessing",
    UncostedCall: "a call that leaves the repository to something the catalog does not price",
    CyclicCall: "a call into a cycle of calls (recursion through other functions)",
    DataDependentLoop: "a loop whose bound depends on the data, not on a size",
    UnboundedLoop: "a loop with no bound at all",
    UnstructuredFlow: "control flow the analysis does not follow",
  };
  const bmax = Math.max(...self.blockers.map((b) => b[1]));
  // "Use it": three ways in, each in a tab of its own; the code is coloured here, at build time (../highlight.mjs)
  const USE = [
    { id: "cli", title: "Command line", sub: "Linux, macOS, anywhere Rust builds", lang: "shell", hl: "sh",
      icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M7 10l3 2.5L7 15M12.5 15.5H17"/></svg>',
      code: `# Linux (amd64, arm64)
curl -fsSL https://raw.githubusercontent.com/styk-tv/ontosys/main/lib/rust/install.sh | sh

# anywhere else: needs Rust and a C compiler
cargo install --locked --git https://github.com/styk-tv/ontosys --tag ${pin.tag} ontosys-cli

# then, at the top of any git repository
ontosys init
ontosys build
ontosys query "SELECT ?f WHERE { ?f a <https://ontosys.io/ns/code#AnalysedFunction> } LIMIT 5"`,
      say: `<code>ontosys build</code> writes the graph to <code>.ontosys/data/</code>: <code>graph.nt</code>, <code>complexity.nt</code> and <code>build.nt</code>. <a href="/cli/">Every command</a>.` },
    { id: "js", title: "JavaScript", sub: "browsers and Node", lang: "javascript", hl: "js",
      icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5C6 5 6 7 6 9s-1.5 3-2.5 3C4.5 12 6 13 6 15s0 4 2.5 4M15.5 5C18 5 18 7 18 9s1.5 3 2.5 3c-1 0-2.5 1-2.5 3s0 4-2.5 4"/></svg>',
      code: `npm install ontosys@${pin.version}

import { load } from "ontosys";

const built = load({
  "graph.nt": await (await fetch("/data/graph.nt")).text(),
  "complexity.nt": await (await fetch("/data/complexity.nt")).text(),
}); // loaded once: each question after this takes milliseconds
const r = built.query(\`
  PREFIX code: <https://ontosys.io/ns/code#>
  SELECT ?f ?depth WHERE { ?f code:transitiveLoopDepth ?depth }
  ORDER BY DESC(?depth) LIMIT 10\`);
built.free(); // its memory, back at once`,
      say: `The package's own WebAssembly, the same bytes as the command line's. <a href="/query/">Ask it here</a>, or <a href="/query/#qb-own">build a folder of your own</a> in this tab.` },
    { id: "py", title: "Python", sub: "3.11 and later", lang: "python", hl: "py",
      icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c-4 0-4 1.6-4 3v2h4.5M12 21c4 0 4-1.6 4-3v-2h-4.5"/><path d="M8 8H5.5C4 8 3 9.5 3 12s1 4 2.5 4H8v-2.5c0-1.4 1-2.5 2.5-2.5h3c1.4 0 2.5-1 2.5-2.5V6c0-1.4-1.6-3-4-3"/><path d="M16 16h2.5c1.5 0 2.5-1.5 2.5-4s-1-4-2.5-4H16"/></svg>',
      code: `pip install ontosys==${pin.version}

import ontosys

files = {"orders.py": open("orders.py", "rb").read()}
shop = ontosys.load(ontosys.build(files, project="shop"))
slow = shop.query("""
PREFIX code: <https://ontosys.io/ns/code#>
SELECT ?function WHERE {
  ?e code:estimates ?function ; code:upperClass code:ON2 }""")`,
      say: `Builds in memory from the bytes you hand it, then answers from the loaded build. <a href="https://pypi.org/project/ontosys/">On PyPI</a>.` },
  ];
  const body = `
<section class="hero" aria-labelledby="hero-h">
  <div>
    <p class="kicker">ontosys ${esc(pin.version)} · Rust · WebAssembly · crates.io · npm · MIT</p>
    <h1 id="hero-h">A repository's code, as a <b>graph</b></h1>
    <p class="lede big">ontosys reads Go, Rust, Python, TypeScript, JavaScript and C, each with the language's own grammar, and writes what it finds as RDF: every function, what it calls and what calls it, how complex it is, and how its work grows, with the assumptions behind that. Then you ask it in SPARQL, at the command line or right here.</p>
    <ul class="claims">
      <li class="claim c-deep"><span class="claim-ico"><svg viewBox="0 0 32 32" aria-hidden="true"><circle class="s" pathLength="1" cx="7" cy="7" r="3"/><path class="s" pathLength="1" d="M9.2 9.2 13.6 13.6"/><circle class="s" pathLength="1" cx="16" cy="16" r="2.6"/><path class="s" pathLength="1" d="M22.4 13.4a7 7 0 1 1-4.1-4"/><path class="s" pathLength="1" d="M18.2 18.2 22.6 22.6"/><circle class="s f" pathLength="1" cx="25" cy="25" r="2.8"/></svg></span><b>Deeper than the syntax tree.</b><span class="claim-t"> It follows what runs. <code>common</code> has one loop, but the loop calls <code>contains</code>, which loops too, so its work grows as O(n²). <a href="#read">Watch it read them</a>.</span></li>
      <li class="claim c-same"><span class="claim-ico"><svg viewBox="0 0 32 32" aria-hidden="true"><rect class="s" pathLength="1" x="3" y="4.5" width="9" height="7" rx="1.6"/><rect class="s" pathLength="1" x="3" y="20.5" width="9" height="7" rx="1.6"/><path class="s" pathLength="1" d="M12 8c5 0 6 8 9.4 8M12 24c5 0 6-8 9.4-8"/><circle class="s f" pathLength="1" cx="25" cy="16" r="3.2"/></svg></span><b>One answer everywhere.</b><span class="claim-t"> The command line and the npm package give the same bytes for the same query, and every release compares them by SHA-256. <a href="#ask">Ask it here</a>, in a Web Worker, on the package's own WebAssembly.</span></li>
      <li class="claim c-check"><span class="claim-ico"><svg viewBox="0 0 32 32" aria-hidden="true"><circle class="s" pathLength="1" cx="16" cy="16" r="11.5"/><path class="s" pathLength="1" d="M10.6 16.4l3.8 3.8 7.2-8"/></svg></span><b>Checked against each language's own tools.</b><span class="claim-t"> ${fmt(edges)} call edges compared with go/types, rust-analyzer, jedi, the TypeScript compiler and clang: ${dis === 1 ? "one disagreement" : `${dis} disagreements`}. <a href="#accuracy">The table</a>.</span></li>
      <li class="claim c-rdf"><span class="claim-ico"><svg viewBox="0 0 32 32" aria-hidden="true"><circle class="s f" pathLength="1" cx="6.5" cy="16" r="3.4"/><path class="s" pathLength="1" d="M10.4 16h9.4M17 12.8l3.2 3.2-3.2 3.2"/><rect class="s" pathLength="1" x="21.6" y="12" width="8" height="8" rx="1.4"/><path class="s" pathLength="1" d="M10 8.5h8M10 23.5h5"/></svg></span><b>Plain RDF, named terms.</b><span class="claim-t"> N-Triples and Turtle any RDF tool reads, described by an OWL vocabulary of ${fmt(terms)} terms, and every <code>ontosys.io/ns/</code> IRI opens <a href="/ns/">its own entry here</a>.</span></li>
    </ul>
    <p class="cta"><a class="btn" href="/graph/">ontosys, read by itself</a><a class="btn ghost" href="/query/">Ask it in SPARQL</a><a class="btn ghost" href="/lab/">Enter the lab</a></p>
    <p class="wasm">WebAssembly: loads when the first figure asks</p>
  </div>
</section>

<section class="sec" id="read" aria-labelledby="read-h">
  <h2 id="read-h">Watch it read three functions</h2>
  <p>One Python file, the example from the npm package's README. Each step draws what the graph holds after it, and beside it the answer to the question that finds it, as ontosys answered it when this site was built. As the figure plays, your browser asks the same build the same question with ontosys's WebAssembly, and says whether its answer is the same, byte for byte.</p>
  <div class="scene read-scene" id="read-scene">
    <div class="read-grid">
      <div class="read-code"><p class="pane-h">orders.py</p><pre class="codepane" id="read-src"></pre></div>
      <div class="read-svg" id="read-svg"></div>
      <div class="read-out"><p class="pane-h">What the graph holds <span id="read-check" class="check"></span></p><pre class="read-q" id="read-q"></pre><div class="read-a" id="read-a"></div></div>
    </div>
  </div>
</section>

<section class="sec" id="ask" aria-labelledby="ask-h">
  <h2 id="ask-h">Ask it, in your browser</h2>
  <p>The same build, ${fmt(shop.triples)} triples, and three questions about it. A Web Worker loads ontosys's WebAssembly from this site, fetches the build, and answers: the questions take turns by themselves until you choose one, and you can change any of them and run it again. Nothing leaves your browser.</p>
  <div class="ask2" id="ask-box">
    <div class="ask-qs" role="tablist" aria-label="Questions">
      ${QUESTIONS.map((q, i) => `<button type="button" role="tab" class="ask-q q-${q.id}" data-q="${q.id}" aria-selected="${i === 0}"><span class="ask-q-ico">${q.icon}</span><span class="ask-q-t"><b>${esc(q.title)}</b><small>${esc(q.hint)}</small></span><i class="ask-q-time" aria-hidden="true"></i></button>`).join("")}
    </div>
    <div class="ask-main">
      ${editorHtml({ id: "ask-ed", body: QUESTIONS[0].sparql, prefixes: PREFIXES, on: `on the <b>shop</b> build · ${fmt(shop.triples)} triples` })}
      <div class="ask-out">
        <div class="ask-out-bar"><div class="seg" role="tablist" aria-label="How to show the answer" id="ask-views"></div><span class="ask-said" id="ask-said" role="status">Runs by itself once it is in view.</span></div>
        <div class="ask-fig" id="ask-fig" aria-live="polite"><p class="empty">The answer appears here, drawn.</p></div>
        <div class="ask-chips pn-chips" id="ask-chips"></div>
      </div>
    </div>
  </div>
  <p class="note">More builds, eighteen questions, and every answer drawn by its shape: <a href="/query/">the query page</a>, which also builds <a href="/query/#qb-own">a folder of your own</a>, in this tab. In Node or a bundler: <code>npm install ontosys</code>, then <code>load(files)</code> once and <code>.query(sparql)</code> as often as you like.</p>
</section>

<section class="sec" id="self" aria-labelledby="self-h">
  <h2 id="self-h">ontosys, read by itself</h2>
  <p>ontosys's own repository at ${esc(pin.tag)}, built by its own command line: ${fmt(self.functions)} functions in ${fmt(self.files.length)} files, ${fmt(self.calls)} calls between them, and ${fmt(self.triples)} triples. Each square is a folder of its code, as large as the functions in it and coloured by the worst growth any of them states.</p>
  <div class="stats">
    <div class="stat"><b>${fmt(self.functions)}</b><span>functions analysed</span></div>
    <div class="stat"><b>${fmt(self.calls)}</b><span>calls between them</span></div>
    <div class="stat"><b>${fmt(self.triples)}</b><span>triples</span></div>
    <div class="stat"><b>${mb(self.graphBytes + self.complexityBytes)}</b><span>of N-Triples</span></div>
    <div class="stat"><b>${fmt(self.cycles.length)}</b><span>cycles of calls</span></div>
  </div>
  <figure class="scene" id="self-map"><div id="self-svg"></div></figure>
  <p class="cta"><a class="btn ghost" href="/graph/">Every folder, function and call →</a></p>
</section>

<section class="sec" id="growth" aria-labelledby="growth-h">
  <h2 id="growth-h">How work grows, and when it will not say</h2>
  <p>Every function gets a growth estimate: a class on every path and one at worst, from O(1) to exponential, with the assumptions it rests on. Loops are followed through calls, and calls that leave the repository are priced from a catalog of ${fmt(catalog.entries.length)} standard-library operations. When something in a body is unknown, ontosys states no upper bound, and says what stopped it.</p>
  <figure class="scene" id="growth-fig"><div id="growth-svg"></div></figure>
  <div class="cols2">
    <div>
      <h3>The worst case, across ontosys's own code</h3>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Upper bound</th><th class="r">Functions</th><th></th></tr></thead><tbody>
      ${GROWTH.map(([g, label]) => `<tr><td><span class="gc ${g}">${label}</span></td><td class="r">${fmt(self.growth.upper[g] || 0)}</td><td><span class="bar gf-${g} grow-bar" data-w="${(((self.growth.upper[g] || 0) / growthMax) * 100).toFixed(1)}"></span></td></tr>`).join("")}
      <tr><td><span class="gc none">no bound stated</span></td><td class="r">${fmt(self.growth.noBound)}</td><td class="note">${((self.growth.noBound / self.functions) * 100).toFixed(0)}% of functions</td></tr>
      </tbody></table></div>
    </div>
    <div>
      <h3>What stops a bound</h3>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Blocker</th><th class="r">Times</th></tr></thead><tbody>
      ${self.blockers.map(([k, n]) => `<tr><td><a href="/ns/code/#${esc(k)}"><code>${esc(k)}</code></a><br><small>${esc(blockerWords[k] || "")}</small></td><td class="r">${fmt(n)}<br><span class="bar grow-bar" data-w="${((n / bmax) * 100).toFixed(1)}"></span></td></tr>`).join("")}
      </tbody></table></div>
    </div>
  </div>
</section>

<section class="sec" id="accuracy" aria-labelledby="acc-h">
  <h2 id="acc-h">Call edges, checked against each language's own tools</h2>
  <p>A call edge says which function a call reaches. On real projects, every edge ontosys wrote was compared with what each language's own tooling says the call reaches.</p>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Language</th><th>Checked against</th><th class="r">Call edges</th><th class="r">Disagreements</th><th></th></tr></thead><tbody>
  ${acc.map((r) => `<tr><td>${esc(r.language)}</td><td>${esc(r.against)}</td><td class="r">${fmt(r.edges)}</td><td class="r">${esc(r.disagreements)}</td><td><span class="bar grow-bar" data-w="${((r.edges / Math.max(...acc.map((x) => x.edges))) * 100).toFixed(1)}"></span></td></tr>`).join("")}
  </tbody></table></div>
  ${pin.accuracyNote ? `<p class="note">¹ ${esc(pin.accuracyNote)}</p>` : ""}
</section>

<section class="sec" id="ways" aria-labelledby="ways-h">
  <h2 id="ways-h">Three ways in, kept apart</h2>
  <p>The command line builds and asks; the explorer shows one built graph and never fetches a repository; the live page streams a repository into your browser and builds it there. Each does its own job, and they link to each other.</p>
  <ul class="cards">
    <li><a class="card" href="/cli/"><span class="tag">Command line</span><h3>ontosys build, query, diff, impact</h3><p>Build the graph of any git repository or folder, ask it in SPARQL, compare two versions function by function, and see which callers a change reaches.</p></a></li>
    <li><a class="card" href="/explorer/"><span class="tag">Explorer</span><h3>ontosys serve</h3><p>One built graph in a browser, read-only: start anywhere and follow links, see what changed between two builds, ask it in SPARQL.</p></a></li>
    <li><a class="card" href="/live/"><span class="tag">Live page</span><h3>A repository, built in your tab</h3><p>A Worker unpacks a repository's git archive as it arrives, builds its graph in WebAssembly, byte for byte the command line's, and keeps it in the browser's private file system.${pin.relay ? " The relay ontosys ships does the same for any commit of yours." : ""}</p></a></li>
    <li><a class="card" href="/query/"><span class="tag">Library</span><h3>npm, crates.io</h3><p>The library in Rust, and in JavaScript as WebAssembly for browsers and Node: the same bytes as the command line.</p></a></li>
  </ul>
</section>

<section class="sec" id="vocab" aria-labelledby="vocab-h">
  <h2 id="vocab-h">A vocabulary, served where it is named</h2>
  <p>What the graph says is said in terms an OWL ontology declares, with SHACL shapes that judge what a build writes. The terms in <code>https://ontosys.io/ns/</code> open here: <a href="/ns/code/#transitiveLoopDepth"><code>code:transitiveLoopDepth</code></a> is a link.</p>
  <ul class="cards">
    ${vocab.ontologies.map((o) => `<li><a class="card" href="${o.id === "narratives" ? "/ns/code/#narratives" : `/ns/${o.id}/`}"><span class="tag">${esc(o.file)}</span><h3>${esc(o.title)} <small>${fmt(vocab.terms.filter((t) => t.onto === o.id).length)} terms</small></h3><p>${esc(o.about)}</p></a></li>`).join("")}
  </ul>
</section>

<section class="sec" id="install" aria-labelledby="install-h">
  <h2 id="install-h">Use it</h2>
  <p>The same graph, three ways in: build and ask at the command line, or load a build and ask it from JavaScript or Python, in the same bytes. Each example below was run as written with ontosys ${esc(pin.version)}.</p>
  <div class="use" id="use">
    <div class="use-tabs" role="tablist" aria-label="Where to use it" hidden>
      ${USE.map((u, i) => `<button type="button" role="tab" class="use-tab u-${u.id}" id="use-t-${u.id}" aria-controls="use-${u.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${u.icon}<span>${u.title}<small>${u.sub}</small></span></button>`).join("")}
    </div>
    ${USE.map((u) => `<div class="use-panel u-${u.id}" role="tabpanel" id="use-${u.id}" aria-labelledby="use-t-${u.id}">
      <h3 class="use-h">${u.title} <small>${u.sub}</small></h3>
      <div class="use-win"><div class="use-bar"><span class="use-lang">${u.lang}</span><button type="button" class="use-copy" data-copy="use-code-${u.id}" hidden>Copy</button></div>
      <pre class="use-code" id="use-code-${u.id}"><code>${highlight(u.code, u.hl)}</code></pre></div>
      <p class="use-say">${u.say}</p>
    </div>`).join("")}
  </div>
</section>`;
  return page({
    section: "",
    bodyClass: "home",
    head: meta({ title: "ontosys: a repository's code as a graph, and SPARQL over it", description: "ontosys reads Go, Rust, Python, TypeScript, JavaScript and C with each language's own grammar, writes every function, call and growth estimate as RDF, and answers SPARQL.", path: "/" }) +
      `\n<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "SoftwareSourceCode", name: "ontosys", description: "A repository's code as an RDF graph, and SPARQL over it.", codeRepository: SITE.repo, programmingLanguage: ["Rust", "JavaScript"], license: "https://opensource.org/licenses/MIT", version: pin.version, author: { "@type": "Person", name: SITE.author, url: SITE.authorUrl } })}</script>`,
    scripts: ["/src/home/home.js"],
    body,
  });
}
