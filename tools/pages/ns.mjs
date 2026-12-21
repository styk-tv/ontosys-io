// The vocabulary: /ns/ (the four ontology files), /ns/code/, /ns/c/, /ns/structure/ (every term, one anchor each, so
// https://ontosys.io/ns/code#cyclomatic opens /ns/code/#cyclomatic), and a page per term at
// /ns/<onto>/<kind>/<LocalName>/, each from src/data/vocab.json (the ontology files at the pin) and src/data/self.json
// (how ontosys's own graph uses the term), with what the three builds a browser can load hold, asked at build time.
import { statSync } from "node:fs";
import { join } from "node:path";
import { meta, page, crumbs, PIN, SITE, esc, fmt, at, mb, clipText } from "../site.mjs";
import { NS, curie, localOf, ontoDir, kindDir, termPath, kindBadge, KINDS, slug, plural, words, clip, inline, ld, css, ttl, statementAt, headerOf, versionOf, highlight, lineAt, histogram, summary, barRow, legend, liveUse, KSHAPE, kindClass, glyph, nodeOf, nodeShape, nodeWord } from "./_ref.mjs";

// the three pages of terms, by namespace
const DIRS = [
  { dir: "code", ns: NS.code, prefix: "code", files: ["code", "narratives"], title: "The code vocabulary", short: "code" },
  { dir: "c", ns: NS.cx, prefix: "cx", files: ["c"], title: "The C vocabulary", short: "c" },
  { dir: "structure", ns: NS.ex, prefix: "ex", files: ["structure"], title: "The structure vocabulary", short: "structure" },
];
// positions say where, not how much: their spread is no figure
const POSITION = /(?:Line|Column|Byte|Offset|^line|^position|variantIndex)$/;
const SCRIPTS = ["/src/ref/ref.js"];
// the terms the vocabulary's own page shows at work, in turn
let awN = 0; // each drawing's own ids, unique on its page
const FEATURED = ["calls", "transitiveLoopDepth", "AnalysedFunction", "upperClass", "ON2", "estimates", "mentions", "cyclomatic", "GrowthEstimate", "loopCount"];

export default async function ns(ctx) {
  const { vocab, self, root } = ctx;
  const live = await liveUse();
  const T = vocab.terms;
  const byIri = new Map(T.map((t) => [t.iri, t]));
  const onto = Object.fromEntries(vocab.ontologies.map((o) => [o.id, o]));
  const selfPred = new Map(self.predicates), selfType = new Map(self.types);
  const selfUri = `/graph/`;
  const SELF = `<a href="${selfUri}">ontosys's own graph</a>`;
  const selfWhat = `ontosys's own code at ${esc(PIN.tag)}, built by its own command line with <code>--narratives</code>: ${fmt(self.triples)} triples`;

  // no two pages may land in one folder on a case-insensitive file system
  const paths = new Map();
  for (const t of T) { const k = termPath(t).toLowerCase(); if (paths.has(k)) throw new Error(`two terms at ${k}: ${paths.get(k)} and ${t.curie}`); paths.set(k, t.curie); }

  // how ontosys's own graph uses each value it was asked about (tools/data.mjs asked these by name)
  const selfInd = new Map();
  const addInd = (local, n, text) => { const iri = NS.code + local; if (!selfInd.has(iri)) selfInd.set(iri, []); selfInd.get(iri).push({ n, text }); };
  for (const [k, n] of self.blockers) addInd(k, n, `blockers give it as their <a href="/ns/code/property/reason/"><code>code:reason</code></a>`);
  for (const [k, n] of self.findings) addInd(k, n, `findings are of this kind (<a href="/ns/code/property/findingKind/"><code>code:findingKind</code></a>)`);
  for (const [k, n] of self.assumptions) addInd(k, n, `times a growth estimate <a href="/ns/code/property/assumes/"><code>code:assumes</code></a> it`);
  for (const [k, n] of self.loops) addInd(k, n, `loops have it as their <a href="/ns/code/property/boundClass/"><code>code:boundClass</code></a>`);
  for (const [g, n] of Object.entries(self.growth.upper)) addInd(g, n, `functions' estimates state it as their <a href="/ns/code/property/upperClass/"><code>code:upperClass</code></a>`);
  for (const [g, n] of Object.entries(self.growth.lower)) addInd(g, n, `functions' estimates state it as their <a href="/ns/code/property/lowerClass/"><code>code:lowerClass</code></a>`);

  const isProp = (t) => t.kind.endsWith("property");
  const selfCount = (t) => (isProp(t) ? selfPred.get(t.iri) || 0 : t.kind === "class" ? selfType.get(t.iri) || 0 : (selfInd.get(t.iri) || []).reduce((a, x) => a + x.n, 0));
  const liveCount = (t, b) => (isProp(t) ? live.pred[b][t.iri] : t.kind === "class" ? live.type[b][t.iri] : live.obj[b][t.iri]) || 0;
  const usesLine = (t) => {
    if (isProp(t)) { const n = selfPred.get(t.iri); return n ? `${fmt(n)} triple${n === 1 ? "" : "s"} in ontosys's own graph` : "not in ontosys's own graph"; }
    if (t.kind === "class") { const n = selfType.get(t.iri); return n ? `${fmt(n)} node${n === 1 ? "" : "s"} in ontosys's own graph` : "no node of it in ontosys's own graph"; }
    const u = selfInd.get(t.iri);
    return u ? u.map((x) => `${fmt(x.n)} ${x.text.replace(/<[^>]+>/g, "")}`).join("; ") : "";
  };

  // a term named in a page: its page here when it is one of the vocabulary's, else its CURIE
  const link = (iri) => { const t = byIri.get(iri); return t ? `<a href="${termPath(t)}"><code>${esc(t.curie)}</code></a>` : `<code>${esc(curie(iri))}</code>`; };
  const curieHref = (c) => { const m = /^(\w+):([\w-]+)$/.exec(c); if (!m || !NS[m[1]]) return null; const t = byIri.get(NS[m[1]] + m[2]); return t ? termPath(t) : null; };
  const fileOf = (t) => onto[t.onto].file;
  const sectionId = (t) => `sec-${t.onto}-${slug(t.section || "terms")}`;

  // the shapes, each with how it picks what it judges (every SHACL target kind, as vocab.json reads them) and its Turtle
  const shapes = vocab.shapes.map((s) => {
    const file = onto[s.onto].file, text = ttl(root, file), lines = text.split("\n");
    const c = curie(s.iri);
    const i = lines.findIndex((l) => l.startsWith(`${c} `));
    const src = i >= 0 ? statementAt(text, i + 1) : "";
    return { subjectsOf: [], objectsOf: [], targetNode: [], or: [], ...s, curie: c, local: localOf(s.iri), file, line: i + 1, src };
  });
  const count = (p) => (p.min != null && p.max != null ? (p.min === p.max ? `exactly ${p.min}` : `${p.min} to ${p.max}`) : p.min != null ? `at least ${p.min}` : p.max != null ? `at most ${p.max}` : "any number");
  // the limits on a value, in words: sh:minInclusive 2 is "2 or more", sh:maxLength 200 is "at most 200 characters"
  const bound = (lo, loIn, hi, hiIn) => (lo != null && hi != null ? `from ${fmt(lo)}${loIn ? "" : " (not itself)"} to ${fmt(hi)}${hiIn ? "" : " (not itself)"}` : lo != null ? (loIn ? `${fmt(lo)} or more` : `more than ${fmt(lo)}`) : hi != null ? (hiIn ? `${fmt(hi)} or less` : `less than ${fmt(hi)}`) : null);
  const limits = (p) => {
    const range = bound(p.minInclusive ?? p.minExclusive, p.minInclusive != null, p.maxInclusive ?? p.maxExclusive, p.maxInclusive != null);
    const length = p.minLength != null && p.maxLength != null ? `${fmt(p.minLength)} to ${fmt(p.maxLength)} characters` : p.maxLength != null ? `at most ${fmt(p.maxLength)} characters` : p.minLength != null ? `at least ${fmt(p.minLength)} characters` : null;
    return [range, length].filter(Boolean);
  };
  const valueOf = (p) => [p.datatype && link(p.datatype), p.class && `a ${link(p.class)}`, p.in && `one of ${p.in.map((v) => (v.startsWith("http") ? link(v) : `<code>"${esc(v)}"</code>`)).join(", ")}`, p.pattern && `matching <code>${esc(p.pattern)}</code>`, p.nodeKind && `an ${esc(localOf(p.nodeKind))}`, ...limits(p)].filter(Boolean).join("; ") || "any value";
  const judges = (s) => [...s.target.map((c) => `every ${link(c)}`), ...s.subjectsOf.map((p) => `every subject of ${link(p)}`), ...s.objectsOf.map((p) => `every object of ${link(p)}`), ...s.targetNode.map((n) => link(n))].join(", ") || "nothing named";
  // sh:or: a node must meet at least one of the alternatives, each said as its properties
  const cond = (p) => {
    const only = (k) => Object.entries(p).every(([key, v]) => key === "path" || k.includes(key) || v == null);
    if (p.in && only(["in"])) return `${link(p.path)} is one of ${p.in.map((v) => (v.startsWith("http") ? link(v) : `<code>"${esc(v)}"</code>`)).join(", ")}`;
    if (p.min >= 1 && only(["min"])) return `${link(p.path)} is stated`;
    return `${link(p.path)}: ${count(p)}, ${valueOf(p)}`;
  };
  const eitherOf = (alts) => { const said = alts.map((props) => props.map(cond).join(" and ")); return said.length === 2 ? `either ${said[0]}, <em>or</em> ${said[1]}` : `at least one of: ${said.join("; <em>or</em> ")}`; };
  const orText = (s) => (s.or.length ? ` And ${s.or.map(eitherOf).join("; and ")}.` : "");
  const either = (s) => (s.or || []).map((alts) => `<li class="shape-or">And ${eitherOf(alts)}.</li>`).join("");

  const out = [];

  // ================================================================================================ /ns/ ====
  {
    const counts = (id) => Object.fromEntries(KINDS.map(([k]) => [k, T.filter((t) => t.onto === id && t.kind === k).length]));
    const fileSize = (f) => statSync(join(root, "public/ns", f)).size;
    const para = (text) => text.split(/\n\s*\n/).map((p) => `<p>${inline(p.replace(/\n/g, " "))}</p>`).join("");
    const card = (o) => {
      const text = ttl(root, o.file), c = counts(o.id), terms = T.filter((t) => t.onto === o.id);
      const order = KINDS.flatMap(([k]) => terms.filter((t) => t.kind === k));
      const cols = 20, cell = 14;
      const rows = Math.ceil(order.length / cols);
      const shapesUsed = [...new Set(order.map((t) => KSHAPE[kindClass(t.kind)]))];
      const R = (cell - 3) / 2;
      const waffle = `<svg class="waffle" viewBox="0 0 ${cols * cell} ${rows * cell}" role="img" aria-label="${esc(`${o.file}: ${order.length} terms, ${KINDS.filter(([k]) => c[k]).map(([k, many]) => `${c[k]} ${c[k] === 1 ? k : many}`).join(", ")}`)}"><defs>${shapesUsed.map((sh) => `<path id="wf-${o.id}-${sh}" d="${glyph(sh, 0, 0, R)}"/>`).join("")}</defs>${order.map((t, i) => `<a href="${termPath(t)}" tabindex="-1" data-tip="&lt;b&gt;${esc(esc(t.curie))}&lt;/b&gt; ${esc(esc(t.kind))}&lt;br&gt;${esc(esc(t.label || ""))}"><use href="#wf-${o.id}-${KSHAPE[kindClass(t.kind)]}" class="${kindClass(t.kind)}" x="${(i % cols) * cell + cell / 2}" y="${Math.floor(i / cols) * cell + cell / 2}"/></a>`).join("")}</svg>`;
      const where = o.id === "narratives" ? "/ns/code/#narratives" : `/ns/${o.id}/`;
      return `<article class="onto-card" id="${o.id}">
  <p class="tag">${esc(o.file)}${versionOf(text) ? ` · versionInfo ${esc(versionOf(text))}` : ""}</p>
  <h3><a href="${where}">${esc(o.title)}</a> <small>${plural(terms.length, "term")}</small></h3>
  <p class="ns-iri"><code>${esc(o.ns)}</code>${o.id === "structure" ? " <small>(a placeholder, not on ontosys.io)</small>" : ""}</p>
  <p>${esc(o.about)}</p>
  ${waffle}
  <ul class="kcount">${KINDS.filter(([k]) => c[k]).map(([k, many, cls]) => `<li><svg viewBox="0 0 10 10" aria-hidden="true"><path class="${cls}" d="${glyph(KSHAPE[cls], 5, 5, 4.6)}"/></svg><b class="num">${c[k]}</b> ${c[k] === 1 ? k : many}</li>`).join("")}</ul>
  <details><summary>What the file says it is</summary><div class="hdr">${para(headerOf(text))}</div></details>
  <p class="links"><a class="btn small" href="${where}">Every term</a><a class="btn small ghost" href="/ns/${o.file}">${esc(o.file)}, ${mb(fileSize(o.file))}</a><a class="btn small ghost" href="${at(`lib/rust/ontology/${o.file}`)}" rel="noopener">At ${esc(PIN.tag)} on GitHub</a></p>
</article>`;
    };
    // the predicates ontosys's own graph states most, and how much of the vocabulary it uses
    const top = self.predicates.slice(0, 16);
    const tmax = top[0][1];
    const props = T.filter(isProp), classes = T.filter((t) => t.kind === "class");
    const usedP = props.filter((t) => selfPred.get(t.iri)).length, usedC = classes.filter((t) => selfType.get(t.iri)).length;
    const resolve = [
      ["https://ontosys.io/ns/code#cyclomatic", "/ns/code/#cyclomatic", "the term's entry among every code term; its own page is a link from there"],
      ["https://ontosys.io/ns/c#Macro", "/ns/c/#Macro", "the same, for C"],
      ["https://ontosys.io/ns/code", "/ns/code/", "the ontology itself"],
      ["https://ontosys.io/ns/code#LoopShape", "/ns/code/#LoopShape", "a SHACL shape"],
      ["https://ontosys.io/ns/narratives.jsonld", "/ns/narratives.jsonld", "the JSON-LD context every line of narratives.jsonl names"],
      ["https://ontosys.io/ns/code/cost-catalog", "/ns/code/cost-catalog/", "the cost catalog's own IRI"],
    ];
    const body = `${crumbs([["/", "ontosys"], ["/ns/", "Vocabulary"]])}
<header class="page-head">
  <p class="kicker">OWL and SHACL, in Turtle, at ${esc(PIN.tag)}</p>
  <h1>The vocabulary</h1>
  <p class="lede">Everything ontosys writes is said in terms that four Turtle files declare: ${fmt(T.length)} terms, and ${words(shapes.length)} SHACL shapes that judge what a build writes. The terms in <code>https://ontosys.io/ns/</code> are served here: <a href="/ns/code/#cyclomatic"><code>https://ontosys.io/ns/code#cyclomatic</code></a> opens its own entry.</p>
</header>
<div class="stats">
  ${KINDS.filter(([k]) => T.some((t) => t.kind === k)).map(([k, many]) => `<div class="stat"><b>${fmt(T.filter((t) => t.kind === k).length)}</b><span>${many}</span></div>`).join("\n  ")}
  <div class="stat"><b>${fmt(shapes.length)}</b><span>SHACL shapes</span></div>
</div>

<section class="sec" id="at-work" aria-labelledby="aw-h">
  <h2 id="aw-h">Terms at work</h2>
  <p>A term is easiest to see in use. Each of these is one real triple of ${SELF}: the thing a term describes, the term, and what it says. Classes are hexagons, datatype properties diamonds, object properties triangles and individuals circles; the things of the graph keep the shapes the <a href="/query/">query page</a> gives them. They take turns by themselves, and each links to its term's own page.</p>
  ${reel(FEATURED.map((l) => byIri.get(NS.code + l)).filter(Boolean), "Terms at work")}
</section>

<section class="sec" aria-labelledby="files-h">
  <h2 id="files-h">Four files, three namespaces</h2>
  <p>Each square below is one term, coloured by kind and in the order the file declares it; point at one for its name, click it for its page. <code>code.ttl</code> and <code>narratives.ttl</code> both declare terms of <code>https://ontosys.io/ns/code#</code>, so their terms share one page.</p>
  ${legend(KINDS.filter(([k]) => T.some((t) => t.kind === k)).map(([, many, cls]) => [cls, many]))}
  <div class="onto-cards fig-grow">
${vocab.ontologies.map(card).join("\n")}
  </div>
</section>

<section class="sec" aria-labelledby="serve-h">
  <h2 id="serve-h">The files this site serves</h2>
  <p>Each file is the one in <code>lib/rust/ontology/</code> at ${esc(PIN.tag)}, byte for byte, and is the same file a build writes beside its graph in <code>.ontosys/data/</code>.</p>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>File</th><th>What it holds</th><th class="r">Size</th></tr></thead><tbody>
  ${vocab.ontologies.map((o) => `<tr><td><a href="/ns/${o.file}"><code>/ns/${esc(o.file)}</code></a></td><td>${esc(o.about)}</td><td class="r nowrap">${mb(fileSize(o.file))}</td></tr>`).join("\n  ")}
  <tr><td><a href="/ns/cost-catalog.ttl"><code>/ns/cost-catalog.ttl</code></a></td><td>What an operation outside the repository costs: data, not vocabulary. <a href="/costs/">Read as tables</a>.</td><td class="r nowrap">${mb(fileSize("cost-catalog.ttl"))}</td></tr>
  <tr><td><a href="/ns/narratives.jsonld"><code>/ns/narratives.jsonld</code></a></td><td>The JSON-LD context each line of <code>narratives.jsonl</code> names, so the lines read as RDF.</td><td class="r nowrap">${mb(fileSize("narratives.jsonld"))}</td></tr>
  </tbody></table></div>
</section>

<section class="sec" aria-labelledby="iri-h">
  <h2 id="iri-h">Where an IRI opens</h2>
  <p>An address without a trailing slash, such as <code>/ns/code</code>, is sent on to <code>/ns/code/</code>, and the browser keeps the part after <code>#</code>, so a term's IRI lands on its entry.</p>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>IRI</th><th>Opens</th><th>What it is</th></tr></thead><tbody>
  ${resolve.map(([i, h, w]) => `<tr><td><code>${esc(i)}</code></td><td><a href="${h}">${esc(h)}</a></td><td>${esc(w)}</td></tr>`).join("\n  ")}
  </tbody></table></div>
  <p class="note"><code>http://example.org/code/</code> is a placeholder namespace ontosys has written since its first release; its terms are described on <a href="/ns/structure/">/ns/structure/</a>, but their IRIs do not lead here. The CodeOntology (<code>co:</code>) and DOAP (<code>doap:</code>) terms belong to those projects.</p>
</section>

<section class="sec" aria-labelledby="shapes-h">
  <h2 id="shapes-h">The shapes that judge a build</h2>
  <p>SHACL shapes in <code>code.ttl</code> say what a build must state: how many of each property a node has, of what type, from which closed set. Each term's page lists the shapes that name it.</p>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Shape</th><th>Judges</th><th class="r">Constraints</th><th>Declared</th></tr></thead><tbody>
  ${shapes.map((s) => `<tr><td><a href="/ns/code/#${esc(s.local)}"><code>${esc(s.curie)}</code></a></td><td>${judges(s)}</td><td class="r">${s.props.length}</td><td><a href="${lineAt(s.file, s.line)}" rel="noopener">${esc(s.file)}:${s.line}</a></td></tr>`).join("\n  ")}
  </tbody></table></div>
</section>

<section class="sec" aria-labelledby="self-h">
  <h2 id="self-h">What ontosys's own graph says most</h2>
  <p>${selfWhat}. These are the ${top.length} predicates it states most often; ${fmt(usedP)} of the vocabulary's ${fmt(props.length)} properties and ${fmt(usedC)} of its ${fmt(classes.length)} classes appear in it.</p>
  ${legend([["k-object", "object properties"], ["k-data", "datatype properties"], ["k-other", "RDF and RDFS, not ontosys's own"]])}
  <div class="sb-fig fig-grow">
    ${top.map(([iri, n]) => { const t = byIri.get(iri); return barRow({ href: t ? termPath(t) : null, label: `<code>${esc(curie(iri))}</code>`, title: `${curie(iri)}: ${fmt(n)} triples`, parts: [{ n, cls: t ? (t.kind === "object property" ? "k-object" : "k-data") : "k-other", title: `${curie(iri)}, ${fmt(n)} triples` }], total: n, max: tmax }); }).join("\n    ")}
  </div>
  <p class="note">Counted by <code>SELECT ?p (COUNT(*) AS ?n) WHERE { ?s ?p ?o } GROUP BY ?p</code> over the build's <code>graph.nt</code>, <code>complexity.nt</code>, <code>build.nt</code> and <code>narratives.jsonl</code>, loaded as one store. Every folder and function of that build: <a href="/graph/">the graph page</a>.</p>
</section>`;
    out.push({
      path: "ns/index.html", priority: 0.9,
      llms: { title: "The vocabulary", about: `the four ontology files ontosys writes its graph in (${T.length} OWL terms, ${shapes.length} SHACL shapes), the namespaces they declare, and where each IRI opens` },
      html: page({ section: "ns", head: meta({ title: "The ontosys vocabulary: OWL terms and SHACL shapes", description: `The ${T.length} terms ontosys writes its code graphs in, from four Turtle files at ${PIN.tag}: code, narratives, C and structure, with the ${shapes.length} SHACL shapes that judge a build.`, path: "/ns/" }) + css + ld({ "@context": "https://schema.org", "@type": "DefinedTermSet", name: "ontosys vocabulary", url: `${SITE.url}/ns/`, description: "The OWL terms and SHACL shapes ontosys writes its code graphs in.", version: PIN.version }), scripts: SCRIPTS, body }),
    });
  }

  // =========================================================================== /ns/code/, /ns/c/, /ns/structure/ ====
  for (const D of DIRS) {
    const terms = T.filter((t) => D.files.includes(t.onto));
    const ids = new Set(["main", "filter", "filter-n", "shapes"]);
    const id = (s) => { if (ids.has(s)) throw new Error(`/ns/${D.dir}/: the id ${s} twice`); ids.add(s); return s; };
    const groups = [];
    for (const f of D.files) {
      const secs = [];
      for (const t of terms.filter((x) => x.onto === f).sort((a, b) => a.line - b.line)) {
        let s = secs.find((x) => x.name === t.section);
        if (!s) secs.push((s = { name: t.section, id: sectionId(t), terms: [] }));
        s.terms.push(t);
      }
      groups.push({ file: f, o: onto[f], secs });
    }
    const max = Math.max(...groups.flatMap((g) => g.secs.map((s) => s.terms.length)));
    const kinds = KINDS.filter(([k]) => terms.some((t) => t.kind === k));
    const figure = `<div class="sb-fig fig-grow" role="list" aria-label="Terms by section">
    ${groups.map((g) => `${D.files.length > 1 ? `<p class="sb-h" role="presentation">${esc(g.o.file)}</p>` : ""}
    ${g.secs.map((s) => `<div role="listitem">${barRow({ href: `#${s.id}`, label: inline(s.name), title: `${s.name}: ${kinds.map(([k, many]) => { const n = s.terms.filter((t) => t.kind === k).length; return n ? `${n} ${n === 1 ? k : many}` : ""; }).filter(Boolean).join(", ")}`, parts: kinds.map(([k, many, cls]) => { const n = s.terms.filter((t) => t.kind === k).length; return { n, cls, title: `${n} ${n === 1 ? k : many}` }; }), total: s.terms.length, max })}</div>`).join("\n    ")}`).join("\n    ")}
  </div>`;
    const li = (t) => `<li id="${id(t.local)}" data-find="${esc(`${t.curie} ${t.label || ""} ${t.kind} ${t.comment || ""}`.toLowerCase())}">
      <a class="tn" href="${termPath(t)}">${esc(t.curie)}</a><span class="tk">${esc(t.kind)}</span>
      <p><b>${esc(t.label || t.local)}</b>${t.comment ? `. ${esc(t.comment)}` : ""}</p>
      <p class="uses">${[t.range.length ? `range ${t.range.map((r) => esc(curie(r))).join(", ")}` : "", t.subClassOf.length ? `subclass of ${t.subClassOf.map((r) => esc(curie(r))).join(", ")}` : "", t.typeOf.length ? `a ${t.typeOf.map((r) => esc(curie(r))).join(", ")}` : "", t.domain.length ? `domain ${t.domain.map((r) => esc(curie(r))).join(", ")}` : "", esc(usesLine(t))].filter(Boolean).join(" · ")}</p>
    </li>`;
    const sections = groups.map((g) => `<section class="ns-file" id="${id(g.file === "code" && D.dir === "code" ? "code-ttl" : g.file === "narratives" ? "narratives" : `${g.file}-ttl`)}" aria-labelledby="${g.file}-h" data-group>
  <h2 id="${id(`${g.file}-h`)}">${esc(g.o.file)} <small>${plural(g.secs.reduce((a, s) => a + s.terms.length, 0), "term")}</small></h2>
  <div class="ns-hdr">${headerOf(ttl(root, g.o.file)).split(/\n\s*\n/).map((p) => `<p>${inline(p.replace(/\n/g, " "))}</p>`).join("")}<p class="note"><a href="/ns/${esc(g.o.file)}">${esc(g.o.file)}</a> as served · <a href="${at(`lib/rust/ontology/${g.o.file}`)}" rel="noopener">at ${esc(PIN.tag)} on GitHub</a></p></div>
  ${g.secs.map((s) => `<div class="ns-sec" data-group>
  <h3 id="${id(s.id)}">${inline(s.name)} <small>${s.terms.length}</small></h3>
  <ul class="terms">
    ${s.terms.map(li).join("\n    ")}
  </ul></div>`).join("\n  ")}
</section>`).join("\n");
    const myShapes = shapes.filter((s) => D.files.includes(s.onto));
    const shapeList = myShapes.length ? `<section class="ns-file" id="shapes" aria-labelledby="shapes-h" data-group>
  <h2 id="${id("shapes-h")}">SHACL shapes <small>${myShapes.length}</small></h2>
  <p class="note">What a build must state, as <code>code.ttl</code> writes it: each shape picks the nodes it judges and says, property by property, how many values each may have and of what kind. A term's page shows each shape that names it, with its Turtle.</p>
  <ul class="terms shapes">
    ${myShapes.map((s) => `<li id="${id(s.local)}" data-find="${esc(`${s.curie} shape ${s.props.map((p) => curie(p.path)).join(" ")} ${s.target.map(curie).join(" ")}`.toLowerCase())}">
      <a class="tn" href="${lineAt(s.file, s.line)}" rel="noopener">${esc(s.curie)}</a><span class="tk">node shape</span>
      <p>Judges ${judges(s)}.</p>
      <ul class="shape-props">${s.props.map((p) => `<li>${link(p.path)}: ${count(p)}, ${valueOf(p)}</li>`).join("")}${either(s)}</ul>
    </li>`).join("\n    ")}
  </ul>
</section>` : "";
    const stats = kinds.map(([k, many]) => `<div class="stat"><b>${terms.filter((t) => t.kind === k).length}</b><span>${many}</span></div>`).join("") + (myShapes.length ? `<div class="stat"><b>${myShapes.length}</b><span>SHACL shapes</span></div>` : "");
    const lede = D.dir === "code"
      ? `Every term of <code>https://ontosys.io/ns/code#</code>: ${fmt(terms.length)} terms, from <code>code.ttl</code> (structure and complexity) and <code>narratives.ttl</code> (the repository's own words). The IRI <code>https://ontosys.io/ns/code#&lt;name&gt;</code> opens its entry on this page, and each entry links to the term's own page.`
      : D.dir === "c"
        ? `Every term of <code>https://ontosys.io/ns/c#</code>: the ${fmt(terms.length)} terms <code>c.ttl</code> adds for C builds, beside the language-neutral ones of <a href="/ns/code/">code</a>. The IRI <code>https://ontosys.io/ns/c#&lt;name&gt;</code> opens its entry on this page.`
        : `The ${fmt(terms.length)} terms <code>structure.ttl</code> declares for the declarations of Rust, Python, Go, TypeScript and JavaScript: files, modules, types, members, parameters, imports.`;
    const notHere = D.dir === "structure" ? `<div class="callout"><b>These IRIs are not on ontosys.io.</b> <code>http://example.org/code/</code> is a placeholder namespace ontosys has written since its first release, and <code>co:</code> and <code>doap:</code> are borrowed from CodeOntology and DOAP. None of them leads to this page. This page describes them as ontosys uses them, at ${esc(PIN.tag)}; the file says a later move to an ontosys.io namespace will map from it.</div>` : "";
    const body = `${crumbs([["/", "ontosys"], ["/ns/", "Vocabulary"], [`/ns/${D.dir}/`, D.short]])}
<header class="page-head">
  <p class="kicker">${D.files.map((f) => `<code>${esc(onto[f].file)}</code>`).join(" and ")} at ${esc(PIN.tag)} · namespace <code>${esc(D.ns)}</code></p>
  <h1>${esc(D.title)}</h1>
  <p class="lede">${lede}</p>
</header>
${notHere}
<div class="stats">${stats}</div>
<section class="ns-work" aria-labelledby="aw-h">
  <h2 id="aw-h">At work, one from each section</h2>
  ${reel(terms.filter((t) => atWork(t)).filter((t, i, a) => a.findIndex((x) => x.section === t.section) === i), `${D.short} terms at work`)}
</section>
<section aria-labelledby="by-h" class="ns-fig">
  <h2 id="by-h" class="sr-h">Terms by section</h2>
  ${figure}
  ${legend(kinds.map(([, many, cls]) => [cls, many]))}
  <p class="note">Each bar is one section of the file, as the file's own headings divide it, coloured by kind; click one to go to it. Uses are counted in ${SELF} (${selfWhat}).</p>
</section>
<div class="filter-bar" role="search">
  <label for="filter">Find a term</label>
  <input type="search" id="filter" data-filter="#ns-list" placeholder="a name, a word of its comment, a kind" autocomplete="off" spellcheck="false" aria-describedby="filter-n">
  <output id="filter-n" class="note" data-count aria-live="polite">${fmt(terms.length + myShapes.length)} ${myShapes.length ? "terms and shapes" : "terms"}</output>
</div>
<div id="ns-list" data-noun="${myShapes.length ? "terms and shapes" : "terms"}">
${sections}
${shapeList}
<p class="note" data-empty hidden>No term matches.</p>
</div>`;
    out.push({
      path: `ns/${D.dir}/index.html`, priority: 0.8,
      llms: { title: D.title, about: D.dir === "structure" ? `the ${terms.length} terms of structure.ttl (http://example.org/code/, CodeOntology, DOAP), as ontosys uses them` : `every term of ${D.ns} (${terms.length}), one anchor each, so ${D.ns}<name> opens ${SITE.url}/ns/${D.dir}/#<name>` },
      html: page({ section: "ns", head: meta({ title: `${D.title} (${D.ns}) | ontosys`, description: `${D.title} of ontosys at ${PIN.tag}: ${terms.length} terms${myShapes.length ? ` and ${myShapes.length} SHACL shapes` : ""}, each with its kind, label, comment and range, and how ontosys's own graph uses it.`, path: `/ns/${D.dir}/` }) + css + ld({ "@context": "https://schema.org", "@type": "DefinedTermSet", name: `ontosys ${D.short} vocabulary`, url: `${SITE.url}/ns/${D.dir}/`, identifier: D.ns, version: PIN.version }), scripts: [...SCRIPTS, "/src/ref/filter.js"], body }),
    });

    // ======================================================================== a page per term ====
    for (const g of groups) for (const s of g.secs) s.terms.forEach((t, i) => out.push(termPage(t, s, i, g)));
  }

  function termPage(t, sec, i, g) {
    const path = termPath(t);
    const file = fileOf(t), text = ttl(root, file);
    const prev = sec.terms[i - 1], next = sec.terms[i + 1];
    const dir = ontoDir(t);
    const members = T.filter((x) => x.typeOf.includes(t.iri));
    const subs = T.filter((x) => x.subClassOf.includes(t.iri));
    const ranged = T.filter((x) => x.range.includes(t.iri));
    const inverse = T.filter((x) => x.inverseOf.includes(t.iri));
    const siblings = t.kind === "individual" ? T.filter((x) => x !== t && x.typeOf.some((c) => t.typeOf.includes(c))) : [];
    const judgedAsTarget = shapes.filter((s) => s.target.includes(t.iri));
    const judgedAsPath = shapes.flatMap((s) => s.props.filter((p) => p.path === t.iri).map((p) => ({ s, p })));
    // a term named in one side of a shape's sh:or: the whole either/or is the rule, never one side alone
    const judgedInOr = shapes.flatMap((s) => s.or.filter((alts) => alts.flat().some((p) => p.path === t.iri)).map((alts) => ({ s, alts })));
    const allowedIn = shapes.flatMap((s) => s.props.filter((p) => p.in && p.in.includes(t.iri)).map((p) => ({ s, p })));
    const subjectShapes = shapes.filter((s) => s.subjectsOf.includes(t.iri));

    const fact = (k, v) => (v ? `<dt>${k}</dt><dd>${v}</dd>` : "");
    const list = (a) => a.map(link).join(", ");
    const facts = `<dl class="facts">
  ${fact("IRI", `<code class="iri-full">${esc(t.iri)}</code>`)}
  ${fact("Kind", kindBadge(t.kind))}
  ${fact("Label", esc(t.label || ""))}
  ${fact("Comment", t.comment ? esc(t.comment) : `<span class="muted">none in the file</span>`)}
  ${isProp(t) ? fact("Range", t.range.length ? list(t.range) : `<span class="muted">none declared</span>`) : ""}
  ${isProp(t) ? fact("Domain", t.domain.length ? list(t.domain) : `<span class="muted">none: the file gives properties no rdfs:domain, so using one never types its subject</span>`) : ""}
  ${fact("Subclass of", list(t.subClassOf))}
  ${fact("Sub-property of", list(t.subPropertyOf))}
  ${fact("Inverse of", list(t.inverseOf))}
  ${fact("Inverse", inverse.map((x) => link(x.iri)).join(", "))}
  ${fact("A member of", list(t.typeOf))}
  ${fact("Declared", `<a href="${lineAt(file, t.line)}" rel="noopener">${esc(file)}, line ${t.line}</a>, in the section <a href="/ns/${dir}/#${sectionId(t)}">${inline(t.section || "")}</a>`)}
</dl>`;

    const rel = [];
    if (members.length) rel.push(`<h3>Its individuals <small>${members.length}</small></h3><ul class="chips">${members.map((x) => `<li><a class="chip" href="${termPath(x)}"><code>${esc(x.curie)}</code> ${esc(x.label || "")}</a></li>`).join("")}</ul>`);
    if (subs.length) rel.push(`<h3>Its subclasses</h3><ul class="chips">${subs.map((x) => `<li><a class="chip" href="${termPath(x)}"><code>${esc(x.curie)}</code></a></li>`).join("")}</ul>`);
    if (ranged.length) rel.push(`<h3>Properties whose values are one</h3><ul class="chips">${ranged.map((x) => `<li><a class="chip" href="${termPath(x)}"><code>${esc(x.curie)}</code></a></li>`).join("")}</ul>`);
    if (siblings.length) rel.push(`<h3>The other members of ${list(t.typeOf)}</h3><ul class="chips">${siblings.map((x) => `<li><a class="chip" href="${termPath(x)}"><code>${esc(x.curie)}</code> ${esc(x.label || "")}</a></li>`).join("")}</ul>`);

    const shapeRows = [
      ...judgedAsTarget.map((s) => `<li><a href="/ns/code/#${esc(s.local)}"><code>${esc(s.curie)}</code></a> judges every ${link(t.iri)}: ${s.props.map((p) => `${link(p.path)} ${count(p)}, ${valueOf(p)}`).join("; ")}.${orText(s)}</li>`),
      ...subjectShapes.map((s) => `<li><a href="/ns/code/#${esc(s.local)}"><code>${esc(s.curie)}</code></a> judges every subject of ${link(t.iri)}: ${s.props.map((p) => `${link(p.path)} ${count(p)}, ${valueOf(p)}`).join("; ")}.${orText(s)}</li>`),
      ...judgedAsPath.filter(({ s }) => !subjectShapes.includes(s)).map(({ s, p }) => `<li>In <a href="/ns/code/#${esc(s.local)}"><code>${esc(s.curie)}</code></a>, which judges ${judges(s)}: ${count(p)}, ${valueOf(p)}.</li>`),
      ...judgedInOr.filter(({ s }) => !judgedAsTarget.includes(s) && !subjectShapes.includes(s)).map(({ s, alts }) => `<li>In <a href="/ns/code/#${esc(s.local)}"><code>${esc(s.curie)}</code></a>, which judges ${judges(s)}, as one side of a choice: ${eitherOf(alts)}.</li>`),
      ...allowedIn.map(({ s, p }) => `<li>An allowed value of ${link(p.path)} in <a href="/ns/code/#${esc(s.local)}"><code>${esc(s.curie)}</code></a>, which judges ${judges(s)}.</li>`),
    ];
    const shapeSrc = [...new Set([...judgedAsTarget, ...subjectShapes, ...judgedAsPath.map((x) => x.s), ...judgedInOr.map((x) => x.s), ...allowedIn.map((x) => x.s)])];

    // ---- how ontosys's own graph uses it ----
    let selfHtml = "";
    if (isProp(t)) {
      const n = selfPred.get(t.iri) || 0, ex = self.examples[t.iri], dist = self.intDist[t.iri];
      selfHtml = `<p>${n ? `<b class="big num">${fmt(n)}</b> triple${n === 1 ? " states" : "s state"} it in ${SELF}.` : `${SELF} does not state it: nothing in ontosys's own code at ${esc(PIN.tag)} has it.`}</p>`;
      if (dist && !POSITION.test(t.local) && n) {
        const S = summary(dist);
        if (dist.length === 1) selfHtml += `<p>Every one of them states <b>${fmt(dist[0][0])}</b>.</p>`;
        else selfHtml += `<figure class="hist-fig fig-grow">${histogram(dist, { label: `How often ontosys's own graph states each value of ${t.curie}: ${dist.length} values from ${S.min} to ${S.max}`, unit: n === S.n ? "times stated" : "times stated" })}<figcaption>Each value of <code>${esc(t.curie)}</code> the graph states, and how often: ${fmt(S.n)} values from ${fmt(S.min)} to ${fmt(S.max)}, median ${fmt(S.median)}, mean ${S.mean.toFixed(2)}; the most common is ${fmt(S.mode)} (${fmt(S.modeN)} times).</figcaption></figure>`;
      }
      if (ex) selfHtml += exampleHtml(ex, t);
    } else if (t.kind === "class") {
      const n = selfType.get(t.iri) || 0, ex = self.typeExamples[t.iri];
      selfHtml = `<p>${n ? `<b class="big num">${fmt(n)}</b> node${n === 1 ? " is" : "s are"} a <code>${esc(t.curie)}</code> in ${SELF}.` : `${SELF} has no node of this class: nothing in ontosys's own code at ${esc(PIN.tag)} is one.`}</p>`;
      if (ex) selfHtml += `<p class="note">One of them:</p><pre class="ttl">${highlight(`<${ex.value}>\n    a ${t.curie} .`, curieHref)}${ex.label ? `<span class="cm">  # ${esc(ex.label)}</span>` : ""}</pre>`;
    } else {
      const u = selfInd.get(t.iri);
      selfHtml = u ? `<ul class="self-ind">${u.map((x) => `<li><b class="big num">${fmt(x.n)}</b> ${x.text}</li>`).join("")}</ul>` : `<p class="note">How often ${SELF} uses this value was not counted for this site; the builds below are asked.</p>`;
    }

    // ---- a query that finds it, and the builds a browser can ask ----
    const pfx = t.curie.split(":")[0];
    const P = [`PREFIX ${pfx}: <${NS[pfx]}>`, "PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>"];
    const intRange = t.range.includes(`${NS.xsd}integer`);
    const q = t.kind === "class"
      ? `${P.join("\n")}\nSELECT ?node ?name WHERE {\n  ?node a ${t.curie} .\n  OPTIONAL { ?node rdfs:label ?name }\n} LIMIT 10`
      : t.kind === "individual"
        ? `${P[0]}\nSELECT ?property (COUNT(*) AS ?times) WHERE {\n  ?subject ?property ${t.curie}\n} GROUP BY ?property`
        : `${P.join("\n")}\nSELECT ?subject ?name ?value WHERE {\n  ?subject ${t.curie} ?value .\n  OPTIONAL { ?subject rdfs:label ?name }\n}${intRange ? " ORDER BY DESC(?value)" : ""} LIMIT 10`;
    const counts = live.builds.map((b) => ({ ...b, n: liveCount(t, b.id) }));
    const first = counts.find((b) => b.n) || counts[0];
    const what = isProp(t) ? "triples" : t.kind === "class" ? "nodes" : "uses as a value";
    const ask = `<p>${t.kind === "class" ? "Its nodes, ten at most:" : t.kind === "individual" ? "Which properties have it as their value, and how often:" : `Ten triples that state it${intRange ? ", largest value first" : ""}:`}</p>
<pre class="sparql-pre"><code id="t-q">${esc(q)}</code></pre>
<div class="tbl-wrap"><table class="tbl live-tbl"><caption class="note">In the builds this site serves (counted at build time by ontosys ${esc(PIN.version)}'s WebAssembly)</caption><thead><tr><th>Build</th><th class="r">Its triples</th><th class="r">${isProp(t) ? "Triples stating it" : t.kind === "class" ? "Nodes of it" : "Uses as a value"}</th></tr></thead><tbody>
${counts.map((b) => `<tr><td><b>${esc(b.title)}</b><br><small>${esc(b.about)}</small></td><td class="r">${fmt(b.triples)}</td><td class="r">${fmt(b.n)}</td></tr>`).join("\n")}
</tbody></table></div>
<div class="run-row"><label for="t-build">Ask</label><select id="t-build">${counts.map((b) => `<option value="${b.id}"${b === first ? " selected" : ""}>${esc(b.title)} (${fmt(b.n)} ${what})</option>`).join("")}</select><button type="button" class="btn small" id="t-run">Run it in your browser</button><span class="wasm">WebAssembly: loads when you run it</span></div>
<div class="answer" id="t-answer" aria-live="polite"><p class="empty">The answer appears here: the query above, run by ontosys's WebAssembly in a Worker, over the build you pick.</p></div>`;

    const decl = statementAt(text, t.line);
    const pager = `<nav class="pager" aria-label="In this section">${prev ? `<a class="btn ghost" rel="prev" href="${termPath(prev)}">← <code>${esc(prev.curie)}</code></a>` : `<span></span>`}${next ? `<a class="btn ghost" rel="next" href="${termPath(next)}"><code>${esc(next.curie)}</code> →</a>` : ""}</nav>`;
    const side = `<aside class="term-side" aria-label="${esc(sec.name || "")}">
  <p class="side-h"><a href="/ns/${dir}/#${sec.id}">${inline(sec.name || "")}</a><span>${sec.terms.length}</span></p>
  <ul>${sec.terms.map((x) => `<li><a href="${termPath(x)}"${x === t ? ' aria-current="page"' : ""}><code>${esc(x.local)}</code><span class="sk ${KINDS.find(([k]) => k === x.kind)[2]}" aria-hidden="true"></span></a></li>`).join("")}</ul>
  <p class="side-all"><a href="/ns/${dir}/">Every ${dir === "code" ? "code" : dir === "c" ? "C" : "structure"} term →</a></p>
</aside>`;
    const body = `${crumbs([["/", "ontosys"], ["/ns/", "Vocabulary"], [`/ns/${dir}/`, dir], [`/ns/${dir}/#${sec.id}`, clip(sec.name || "", 40)], [path, t.curie]])}
<div class="term-grid">
<article class="term">
  <header class="page-head term-head">
    <p class="kicker">${kindBadge(t.kind)} <span>in <a href="/ns/${file}"><code>${esc(file)}</code></a></span></p>
    <h1 class="term-title">${esc(t.curie)}</h1>
    <p class="lede">${esc(t.label || t.local)}${t.comment ? `. ${esc(t.comment)}` : ""}</p>
  </header>
  ${atWorkFig(t)}
  ${facts}
  <section class="tsec" aria-labelledby="decl-h">
    <h2 id="decl-h">As ${esc(file)} declares it</h2>
    <pre class="ttl decl">${highlight(decl, curieHref)}</pre>
    <p class="note">Line ${t.line} of <a href="${lineAt(file, t.line)}" rel="noopener">lib/rust/ontology/${esc(file)}</a> at ${esc(PIN.tag)}; the same file is served at <a href="/ns/${file}">/ns/${esc(file)}</a>.</p>
  </section>
  ${rel.length ? `<section class="tsec" aria-labelledby="rel-h"><h2 id="rel-h">Related terms</h2>${rel.join("\n")}</section>` : ""}
  ${shapeRows.length ? `<section class="tsec" aria-labelledby="shape-h"><h2 id="shape-h">The shapes that name it</h2><ul class="shape-list">${shapeRows.join("")}</ul>${shapeSrc.map((s) => `<details class="shape-src"><summary><code>${esc(s.curie)}</code> as <code>${esc(s.file)}</code> writes it, line ${s.line}</summary><pre class="ttl">${highlight(s.src, curieHref)}</pre></details>`).join("")}</section>` : ""}
  <section class="tsec" aria-labelledby="self-h">
    <h2 id="self-h">In ontosys's own graph</h2>
    ${selfHtml}
    <p class="note">The graph is ${selfWhat}.</p>
  </section>
  <section class="tsec" aria-labelledby="ask-h">
    <h2 id="ask-h">Find it with SPARQL</h2>
    ${ask}
  </section>
  ${pager}
</article>
${side}
</div>`;
    const lead = `${t.curie}, ${t.kind} of the ontosys ${dir} vocabulary${t.label && t.label !== t.local ? ` (${t.label})` : ""}: `;
    const desc = lead + (t.comment ? clipText(t.comment, 158 - lead.length) : `declared in ${file}, with its uses in ontosys's own graph.`);
    const termTitle = `${t.curie} (${t.kind}) · ontosys vocabulary`;
    return {
      path: `${path.slice(1)}index.html`, priority: 0.4,
      html: page({
        section: "ns",
        head: meta({ title: termTitle.length > 70 ? `${t.curie} (${t.kind}) · ontosys` : termTitle, description: desc, path }) + css + ld({ "@context": "https://schema.org", "@type": "DefinedTerm", name: t.label || t.local, termCode: t.curie, identifier: t.iri, url: SITE.url + path, ...(t.comment ? { description: t.comment } : {}), inDefinedTermSet: { "@type": "DefinedTermSet", name: `ontosys ${dir} vocabulary`, url: `${SITE.url}/ns/${dir}/` } }),
        scripts: [...SCRIPTS, "/src/ref/term.js"],
        body,
      }),
    };
  }

  // ---- a term at work: one real triple of ontosys's own graph that uses it, drawn as two things and what joins them ----
  // Static SVG, written here: the link draws in when it comes into view, something travels along it, the two ends
  // float; a wide drawing and a tall one, and the page's width picks (src/ref/ref.css).
  function atWork(t) {
    const kc = kindClass(t.kind), id = `aw${++awN}`;
    let L, R, pill, pillCls = kc, count, read;
    const node = (x) => { const n = nodeOf(x.value); return { shape: nodeShape(n.kind), cls: "aw-node", name: x.label || n.name, sub: [nodeWord(n.kind), n.where.split("/").pop()].filter(Boolean).join(" · ") }; };
    const termEnd = (iri) => { const x = byIri.get(iri); return { shape: KSHAPE[x ? kindClass(x.kind) : "k-other"], cls: x ? kindClass(x.kind) : "k-other", name: x ? x.curie : curie(iri), sub: x ? `the ${x.kind}` : "", mono: true }; };
    if (isProp(t)) {
      const ex = self.examples[t.iri];
      if (!ex) return "";
      L = ex.s.type === "iri" ? node(ex.s) : { shape: "square", cls: "aw-node", name: String(ex.s.value).slice(0, 24), sub: "a blank node" };
      if (ex.o.type === "literal") {
        const dt = ex.o.datatype ? curie(ex.o.datatype) : "";
        const num = /integer|decimal|double|float|boolean/.test(dt);
        R = { lit: true, name: num ? String(ex.o.value) : `"${clip(ex.o.value, 26).replace(/"/g, "'")}"`, sub: dt || "text", big: num };
      } else R = byIri.has(ex.o.value) ? termEnd(ex.o.value) : node(ex.o);
      pill = t.curie;
      const n = selfPred.get(t.iri) || 0;
      count = n ? `${fmt(n)} such triple${n === 1 ? "" : "s"} in ontosys's own graph` : "";
      read = `<b>${esc(L.name)}</b> <code>${esc(t.curie)}</code> <b>${esc(R.name)}</b>${ex.o.value === ex.s.value ? ": the same thing at both ends" : ""}`;
    } else if (t.kind === "class") {
      const te = self.typeExamples[t.iri];
      if (!te) return "";
      L = node(te); R = termEnd(t.iri); pill = "a"; pillCls = "aw-type";
      const n = selfType.get(t.iri) || 0;
      count = n ? `${fmt(n)} node${n === 1 ? " is" : "s are"} one, in ontosys's own graph` : "";
      read = `<b>${esc(L.name)}</b> is a <code>${esc(t.curie)}</code>`;
    } else if (t.kind === "individual" && t.typeOf.length) {
      L = termEnd(t.iri); R = termEnd(t.typeOf[0]); pill = "a"; pillCls = "aw-type";
      const u = selfInd.get(t.iri);
      count = u ? `used ${fmt(u.reduce((a, x) => a + x.n, 0))} times in ontosys's own graph` : "";
      read = `<code>${esc(t.curie)}</code> is one of the values of <code>${esc(R.name)}</code>`;
    } else return "";

    const card = (e, x, y, w, h, side) => {
      const gx = x + 34, gy = y + h / 2, tx = x + 66, room = w - 78;
      const nm = e.lit ? e.name : clip(e.name, Math.floor(room / (e.mono ? 8 : 8.6)));
      return `<g class="aw-card aw-${side} ${e.cls || "aw-lit"}">
  <rect class="aw-bg" x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/>
  ${e.lit ? `<text class="aw-val${e.big ? " big" : ""}" x="${x + w / 2}" y="${y + h / 2 + (e.big ? 6 : 2)}" text-anchor="middle">${esc(clip(nm, e.big ? 14 : 30))}</text><text class="aw-sub" x="${x + w / 2}" y="${y + h - 14}" text-anchor="middle">${esc(e.sub)}</text>`
    : `<g class="aw-glyph"><path class="aw-sh" d="${glyph(e.shape, gx, gy, 19)}"/><path class="aw-halo" d="${glyph(e.shape, gx, gy, 26)}"/></g>
  <text class="aw-name${e.mono ? " mono" : ""}" x="${tx}" y="${gy - 2}">${esc(nm)}</text><text class="aw-sub" x="${tx}" y="${gy + 17}">${esc(clip(e.sub, Math.floor(room / 6.4)))}</text>`}
</g>`;
    };
    const pillW = Math.max(46, pill.length * 7.9 + 26);
    const wide = (() => {
      const W = 760, H = 180, w = 236, h = 92, y = 44, a = `M${16 + w},${y + h / 2} C${W / 2 - 90},${y - 18} ${W / 2 + 90},${y - 18} ${W - 16 - w},${y + h / 2}`;
      return `<svg class="aw aw-wide" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${L.name} ${pill === "a" ? "is a" : pill} ${R.name}`)}">
<defs><marker id="${id}-w" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="aw-head ${pillCls}" d="M0,0 L10,5 L0,10 z"/></marker></defs>
<path class="aw-arc ${pillCls}" d="${a}" pathLength="1" marker-end="url(#${id}-w)"/>
<circle class="aw-pulse ${pillCls}" r="4.5"><animateMotion dur="2.8s" begin="1.2s" repeatCount="indefinite" path="${a}" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines=".45 0 .25 1"/></circle>
${card(L, 16, y, w, h, "l")}
${card(R, W - 16 - w, y, w, h, "r")}
<g class="aw-pill ${pillCls}"><rect x="${(W - pillW) / 2}" y="${y - 6}" width="${pillW}" height="28" rx="14"/><text x="${W / 2}" y="${y + 12.5}" text-anchor="middle">${esc(pill)}</text></g>
${count ? `<text class="aw-count" x="${W / 2}" y="${H - 14}" text-anchor="middle">${esc(count)}</text>` : ""}
</svg>`;
    })();
    const tall = (() => {
      const W = 360, w = 328, h = 84, x = 16, y1 = 8, y2 = 244, a = `M${W / 2},${y1 + h} C${W / 2 + 40},${y1 + h + 50} ${W / 2 + 40},${y2 - 50} ${W / 2},${y2}`, H = y2 + h + (count ? 34 : 10);
      return `<svg class="aw aw-tall" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${L.name} ${pill === "a" ? "is a" : pill} ${R.name}`)}">
<defs><marker id="${id}-t" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="aw-head ${pillCls}" d="M0,0 L10,5 L0,10 z"/></marker></defs>
<path class="aw-arc ${pillCls}" d="${a}" pathLength="1" marker-end="url(#${id}-t)"/>
<circle class="aw-pulse ${pillCls}" r="4.5"><animateMotion dur="2.6s" begin="1.2s" repeatCount="indefinite" path="${a}" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines=".45 0 .25 1"/></circle>
${card(L, x, y1, w, h, "l")}
${card(R, x, y2, w, h, "r")}
<g class="aw-pill ${pillCls}"><rect x="${(W - pillW) / 2 - 40}" y="${(y1 + h + y2) / 2 - 14}" width="${pillW}" height="28" rx="14"/><text x="${W / 2 - 40}" y="${(y1 + h + y2) / 2 + 4.5}" text-anchor="middle">${esc(pill)}</text></g>
${count ? `<text class="aw-count" x="${W / 2}" y="${H - 10}" text-anchor="middle">${esc(count)}</text>` : ""}
</svg>`;
    })();
    return { svg: wide + tall, read };
  }
  function reel(ts, label) {
    const slides = ts.map((t) => ({ t, a: atWork(t) })).filter((x) => x.a).slice(0, 10);
    if (!slides.length) return "";
    return `<div class="aw-reel" data-reel aria-roledescription="carousel" aria-label="${esc(label)}">
  <div class="aw-slides">${slides.map(({ t, a }, i) => `<div class="aw-slide${i ? "" : " on"}" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${slides.length}: ${esc(t.curie)}"><figure class="aw-fig fig-grow">${a.svg}<figcaption><a href="${termPath(t)}"><code>${esc(t.curie)}</code></a>, ${esc(t.kind)}${t.section ? ` in ${inline(t.section)}` : ""}: ${a.read}.</figcaption></figure></div>`).join("")}</div>
  <div class="aw-nav" hidden><button type="button" class="aw-prev" aria-label="The term before">‹</button><span class="aw-dots">${slides.map(({ t }, i) => `<button type="button" class="aw-dot" aria-label="${esc(t.curie)}" aria-current="${i === 0}"></button>`).join("")}</span><button type="button" class="aw-next" aria-label="The next term">›</button><button type="button" class="aw-play btn small ghost">Pause</button></div>
</div>`;
  }
  function atWorkFig(t, cap) { const a = atWork(t); return a ? `<figure class="aw-fig fig-grow">${a.svg}<figcaption>${cap || `At work: ${a.read}, one triple of ${SELF}.`}</figcaption></figure>` : ""; }

  function exampleHtml(ex, t) {
    const node = (x) => (x.type === "iri" ? `<${x.value}>` : x.type === "bnode" ? `_:${x.value}` : null);
    const lit = (o) => {
      if (o.datatype === `${NS.xsd}integer` || o.datatype === `${NS.xsd}boolean`) return o.value;
      const v = o.value.length > 360 ? o.value.slice(0, 360) + "…" : o.value;
      return `${JSON.stringify(v)}${o.lang ? `@${o.lang}` : o.datatype && o.datatype !== `${NS.xsd}string` ? `^^${curie(o.datatype)}` : ""}`;
    };
    const o = ex.o.type === "literal" ? lit(ex.o) : node(ex.o);
    const cut = ex.o.type === "literal" && ex.o.value.length > 360;
    return `<p class="note">One of them${ex.s.label ? `, on <b>${esc(ex.s.label)}</b>` : ""}:</p><pre class="ttl">${highlight(`${node(ex.s)}\n    ${t.curie} ${o} .`, curieHref)}</pre>${cut ? `<p class="note">The text is cut at 360 characters here; the graph holds it whole.</p>` : ""}`;
  }

  return out;
}
