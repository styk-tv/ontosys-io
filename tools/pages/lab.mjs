// /lab/: five places, each one idea of ontosys to play with, each checked against what ontosys's graph says. The examples
// are read at build time from the builds the site serves (tools/pages/_lab-data.mjs); the browser draws them, plays them,
// and asks the same build again, live, the question that proves what the figure shows (src/lab/).
import { esc, fmt, meta, page, crumbs, GROWTH } from "../site.mjs";
import { labData } from "./_lab-data.mjs";
import { bench } from "./_lab-bench.mjs";

const GL = Object.fromEntries(GROWTH);
const gc = (g) => (g ? `<span class="gc ${g}">${GL[g] || g}</span>` : `<span class="gc none">not stated</span>`);
const code = (s) => `<code>${esc(s)}</code>`;

const PLACES = [
  ["loops", "Loops through calls", "how loop depth multiplies down a chain"],
  ["no-bound", "Why no bound", "what stops an upper bound, line by line"],
  ["resolving", "Resolving a call", "candidates instead of a guess"],
  ["bounds", "Loop bounds", "how many times each kind of loop runs"],
  ["findings", "Findings", "the shapes ontosys flags, and why they cost"],
];

export default function lab(ctx) {
  const { vocab, self, pin, builds } = ctx;
  const d = labData({ vocab, self, pin });
  ctx.gen("lab", d);
  const cx = builds.find((b) => b.id === "complexity");
  const shop = builds.find((b) => b.id === "shop");
  const reason = Object.fromEntries(d.reasons.map((r) => [r.id, r]));
  const t = d.totals;

  const nav = `<nav class="lab-nav" aria-label="Places in the lab">${PLACES.map(([id, title, sub], i) => `<a class="lab-to-${id}" href="#${id}" data-place="${id}" title="${esc(sub)}"><i>${i + 1}</i><b>${esc(title)}</b></a>`).join("")}<p class="wasm lab-wasm">WebAssembly: loads when the first place asks</p></nav>`;

  const chainRows = [...d.chain.chains, d.chain.shop].map((c) => `<tr><td>${c.map((f) => code(f.name)).join(" → ")}</td><td class="r">${c.map((f) => f.nesting).join(", ")}</td><td class="r">${c.map((f) => f.depth).join(", ")}</td><td>${gc(c[0].upper)}</td></tr>`).join("");

  const loops = `
<section class="place" id="loops" aria-labelledby="loops-h">
  <p class="kicker">1 · <a href="/ns/code/#transitiveLoopDepth">code:transitiveLoopDepth</a></p>
  <h2 id="loops-h">Loops through calls</h2>
  <p>A syntax tree sees the loops written in one function. ontosys follows the calls: a function's loop depth through calls is, as its vocabulary puts it, "the maximum, over the body, of the loops around a call plus the callee's own value". So loops multiply down a chain of calls. Build a chain below: add functions, give each its loops, put each call inside its caller's loops or outside them, and watch the work flow down. <b>This first figure is the rule</b>, worked here in your browser; if every loop runs over the same n, a depth of d is O(n<sup>d</sup>).</p>
  <div class="scene lab-fig" id="chain-toy" data-title="The rule, worked here"></div>
  <h3 class="lab-h3">Real ones: <b>the graph's answer</b></h3>
  <p>Chains of calls from the <b>complexity</b> build (ontosys's own growth estimator, <code>lib/rust/src/complexity</code>: ${fmt(cx.functions)} functions), where the depth is carried by a callee's loops, and the README's example from the <b>shop</b> build, whose estimate states an upper class. Each number on the boxes is the graph's: <code>code:maxLoopNesting</code> and <code>code:transitiveLoopDepth</code>. The graph does not state how many loops sit around each call; the figure shows what the two depths imply. As each chain shows, your browser asks its build for those numbers and checks them against the rule.</p>
  <div class="q-tabs lab-pick" id="chain-pick" role="group" aria-label="Real chains of calls"></div>
  <div class="scene lab-fig" id="chain-real" data-title="The graph's answer"></div>
  <div class="lab-check" id="chain-check"></div>
  <details class="lab-data"><summary>Every chain drawn here, as a table</summary>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Chain</th><th class="r">Own nesting</th><th class="r">Depth through calls</th><th>Upper bound of the first</th></tr></thead><tbody>${chainRows}</tbody></table></div>
    <p class="note">In the complexity build ${fmt(t.withDepth)} of ${fmt(t.functions)} functions have a depth through calls (${Object.entries(d.chain.depthDist).map(([k, v]) => `${fmt(v)} at ${k}`).join(", ")}); for the rest it is absent, as the vocabulary says it is "for recursion, call cycles and indirect calls".</p>
  </details>
</section>`;

  const reasonsHere = d.reasons.filter((r) => r.count);
  const reasonsAbsent = d.reasons.filter((r) => !r.count);
  const noBound = `
<section class="place" id="no-bound" aria-labelledby="nb-h">
  <p class="kicker">2 · <a href="/ns/code/#hasBlocker">code:hasBlocker</a> · <a href="/ns/code/#BlockReason">code:BlockReason</a></p>
  <h2 id="nb-h">Why no bound</h2>
  <p>ontosys states an upper bound only when nothing in a body is unknown. When something is, the estimate keeps a <code>code:Blocker</code> for each construct that stops it, with its reason, its line and the text it read. In the complexity build ${fmt(t.noBound)} of ${fmt(t.functions)} functions have no upper bound, through ${fmt(d.reasons.reduce((s, r) => s + r.count, 0))} blockers. The figure runs down a real function's body, line by line, and stops at each line where a blocker sits; each reason is explained in the words of ontosys's vocabulary (<code>rdfs:comment</code> in code.ttl). It plays through an example of every reason the build holds; pick a reason or a function to hold one.</p>
  <div class="q-tabs lab-pick" id="why-reasons" role="group" aria-label="Block reasons"></div>
  <div class="ctrl lab-fnrow"><label>Function <select id="why-fn" aria-label="Function whose blockers to show"></select></label></div>
  <div class="scene lab-fig" id="why-fig" data-title="A function's blockers"></div>
  <div class="lab-check" id="why-check"></div>
  <details class="lab-data"><summary>The reasons, in ontosys's words, and how often each stops a bound</summary>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Reason</th><th>What it means (code.ttl)</th><th class="r">complexity build</th><th class="r">ontosys, whole</th></tr></thead><tbody>
    ${d.reasons.map((r) => `<tr><td><a href="/ns/code/#${r.id}"><code>${r.id}</code></a></td><td>${esc(r.comment || r.label)}</td><td class="r">${fmt(r.count)}</td><td class="r">${fmt(r.self)}</td></tr>`).join("")}
    </tbody></table></div>
    <p class="note">${reasonsAbsent.map((r) => code(r.id)).join(" and ")} stop no bound in the complexity build, so the figure has no example of ${reasonsAbsent.length === 1 ? "it" : "them"}. The last column counts ontosys's whole repository, from this site's record of its own build.</p>
  </details>
</section>`;

  const r0 = d.resolve;
  const resolving = `
<section class="place" id="resolving" aria-labelledby="rs-h">
  <p class="kicker">3 · <a href="/ns/code/#candidates">code:candidates</a> · <a href="/ns/code/#AmbiguousCall">code:AmbiguousCall</a></p>
  <h2 id="rs-h">Resolving a call</h2>
  <p>A call edge says which function a call reaches. Where the source settles it, ontosys writes <code>code:calls</code> straight to that function. Where it does not (a method on a value whose type the source does not write, a call on a trait), the call goes to a <code>code:ExternalSymbol</code> that lists every repository function it may be, as <code>code:candidates</code>: "possible, not asserted: nothing links a caller to a candidate". The estimate then stops at it as <code>AmbiguousCall</code>. In the complexity build ${fmt(r0.symbols)} symbols list ${fmt(r0.links)} candidates. The figure plays through real ones: solid lines are calls the source settles, dashed ones are candidates. For each, your browser asks the build for the candidates, and whether the caller links to any of them.</p>
  <div class="q-tabs lab-pick" id="rs-pick" role="group" aria-label="Ambiguous calls"></div>
  <div class="scene lab-fig" id="rs-fig" data-title="A call the source does not settle"></div>
  <div class="lab-check" id="rs-check"></div>
  <details class="lab-data"><summary>Every call drawn here, as a table</summary>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Caller</th><th>Calls</th><th>Candidates</th><th>Blocker the estimate keeps</th></tr></thead><tbody>
    ${r0.examples.map((x) => `<tr><td>${code(x.caller.name)}<br><small>${esc(x.caller.file)}</small></td><td>${code(x.symbol.name)}</td><td>${x.candidates.map((c) => `${code(c.name)} <small>${esc(c.file)}</small>`).join("<br>")}</td><td>${x.ambiguous ? `line ${x.ambiguous.line}: ${code(x.ambiguous.text)}` : ""}</td></tr>`).join("")}
    </tbody></table></div>
  </details>
</section>`;

  const boundRows = d.bounds.map((b) => `<tr><td><a href="/ns/code/#${b.id}"><code>${b.id}</code></a></td><td class="r">${fmt(b.count)}</td><td class="r">${fmt(b.self)}</td><td>${b.examples.slice(0, 2).map((e) => `${code(e.expr ?? "(no condition)")} <small>in ${esc(e.fn)}</small>`).join("<br>")}</td></tr>`).join("");
  const bounds = `
<section class="place" id="bounds" aria-labelledby="bd-h">
  <p class="kicker">4 · <a href="/ns/code/#BoundClass">code:BoundClass</a> · <a href="/ns/code/#boundExpression">code:boundExpression</a></p>
  <h2 id="bd-h">Loop bounds</h2>
  <p>Every loop gets one bound class, read from its condition or what it iterates, and the bound as written (<code>code:boundExpression</code>). The class says how many times the loop can run as its input grows: a constant number of times, once per element of a size, until a sentinel such as <code>None</code> ends it, half as many each time, until an event, or not fixed by the text at all. The estimate counts the first four as O(1), O(n), O(n) and O(log n); the last two stop the bound, as <code>UnboundedLoop</code> and <code>DataDependentLoop</code> blockers (that is how <a href="${esc(d.src.estimate)}" rel="noopener">ontosys's estimator</a> reads them). Slide n, or let it grow by itself. Then your browser asks the complexity build, which holds ${fmt(t.loops)} loops, whether every loop of the last two classes is the one that stopped its function's bound.</p>
  <div class="scene lab-fig" id="bd-fig" data-title="Iterations as n grows"></div>
  <div class="q-tabs lab-pick" id="bd-pick" role="group" aria-label="Bound classes"></div>
  <div class="lab-loops" id="bd-loops" aria-live="polite"></div>
  <div class="lab-check" id="bd-check"></div>
  <details class="lab-data"><summary>The classes, with real loops</summary>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Class</th><th class="r">complexity build</th><th class="r">ontosys, whole</th><th>Bounds as written</th></tr></thead><tbody>${boundRows}</tbody></table></div>
  </details>
</section>`;

  const findRows = d.findings.map((f) => `<tr><td><a href="/ns/code/#${f.id}"><code>${f.id}</code></a><br><small>${esc(f.label)}</small></td><td class="r">${fmt(f.count)}</td><td class="r">${fmt(f.self)}</td><td>${f.instances.slice(0, 2).map((x) => `${esc(x.evidence)} <small>${esc(x.fn)}, line ${x.line}</small>`).join("<br>")}</td></tr>`).join("");
  const findings = `
<section class="place" id="findings" aria-labelledby="fd-h">
  <p class="kicker">5 · <a href="/ns/code/#Finding">code:Finding</a> · <a href="/ns/code/#findingKind">code:findingKind</a></p>
  <h2 id="fd-h">Findings</h2>
  <p>Beside the estimate, ontosys flags shapes worth a person's attention, each a <code>code:Finding</code> with its kind, its line and the evidence it read (<code>code:evidenceText</code>). Each kind below is drawn as the work it costs, then shown in the complexity build's own code, asked live of the build. The rules that find them are in <a href="${esc(d.src.findings)}" rel="noopener">findings.rs</a>.</p>
  <div class="q-tabs lab-pick" id="fd-pick" role="group" aria-label="Finding kinds"></div>
  <div class="scene lab-fig" id="fd-fig" data-title="Why it costs"></div>
  <div class="lab-inst" id="fd-inst" aria-live="polite"></div>
  <div class="lab-check" id="fd-check"></div>
  <details class="lab-data"><summary>Every kind, with real instances</summary>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kind</th><th class="r">complexity build</th><th class="r">ontosys, whole</th><th>Evidence</th></tr></thead><tbody>${findRows}</tbody></table></div>
  </details>
</section>`;

  const body = `
${crumbs([["/", "ontosys"], ["/lab/", "Lab"]])}
<header class="page-head lab-head">
  <div>
    <p class="kicker">The lab · ${PLACES.length} places · 2D, and live</p>
    <h1>Lab</h1>
    <p class="lede">Five ideas of ontosys, each built as something to play with, and each checked against what ontosys's own graph says.</p>
  </div>
  <ul class="lab-how">
    <li class="h-play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg><span><b>It plays by itself.</b> Each figure starts when it comes into view.</span></li>
    <li class="h-hold"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h8M18 8h2M4 16h2M12 16h8"/><circle cx="15" cy="8" r="2.6"/><circle cx="9" cy="16" r="2.6"/></svg><span><b>It holds still when you take a control.</b> From there it is yours to change.</span></li>
    <li class="h-check"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7.5 3v5.5c0 4.5-3 8-7.5 9.5-4.5-1.5-7.5-5-7.5-9.5V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg><span><b>It is checked live.</b> Your browser asks a real build in SPARQL, with ontosys ${esc(pin.version)}'s WebAssembly in a Worker, and shows the question it asked and the time it took.</span></li>
  </ul>
</header>
${bench(PLACES)}
<div class="lab-grid">
${nav}
<div class="lab-main">
${loops}
${noBound}
${resolving}
${bounds}
${findings}
</div>
</div>`;

  const html = page({
    section: "lab",
    head: meta({
      title: "Lab: ontosys's ideas to play with, checked live against its graph",
      description: "Five 2D playgrounds: loop depth through calls, why a bound is missing, calls the source does not settle, loop bound classes and findings. Each plays by itself and is checked live against a real ontosys build in your browser.",
      path: "/lab/",
    }),
    scripts: ["/src/lab/lab.js"],
    bodyClass: "lab",
    body,
  });
  return [{
    path: "lab/index.html", html, priority: 0.8,
    llms: { title: "Lab", about: "Five 2D playgrounds of ontosys's ideas (loop depth through calls, blockers of a bound, ambiguous calls and their candidates, loop bound classes, findings), each drawn from and checked live against a real build" },
  }];
}
