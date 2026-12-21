// ontosys at the pinned version, read into the site's data: src/data/*.json (what the pages are written from) and
// public/data/, public/ns/, public/explorer/ (what the pages serve as files).
//
//   ONTOSYS_REPO=<a clone of styk-tv/ontosys> ONTOSYS_BIN=<the ontosys command line at the pin> node tools/data.mjs
//
// The pin is the version of the npm package `ontosys` in package.json. Everything is read at the tag v<pin>, by
// `git show` and `git archive`, so nothing of the clone's working tree (and nothing it does not track) reaches the
// site. The graphs are built by the command line at the pin from those archives, and every number below is asked of
// them in SPARQL through the npm package, the same WebAssembly a visitor's browser runs.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { Parser } from "n3";
import { build as buildInMemory, query, version as wasmVersion } from "ontosys";

const root = fileURLToPath(new URL("..", import.meta.url));
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const PIN = pkg.dependencies.ontosys;
const TAG = `v${PIN}`;
const REPO = process.env.ONTOSYS_REPO;
const BIN = process.env.ONTOSYS_BIN || "ontosys";
if (!REPO) throw new Error("set ONTOSYS_REPO to a clone of styk-tv/ontosys");
if (wasmVersion !== PIN) throw new Error(`node_modules has ontosys ${wasmVersion}, the pin is ${PIN}: run npm ci`);

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: "utf8", maxBuffer: 1 << 30, ...opts });
const git = (...args) => run("git", ["-C", REPO, ...args]);
const show = (path) => git("show", `${TAG}:${path}`);
const sha256 = (b) => createHash("sha256").update(b).digest("hex");
const out = (p, data) => {
  const f = join(root, p);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, typeof data === "string" || data instanceof Uint8Array ? data : JSON.stringify(data, null, 1) + "\n");
};
const say = (...a) => console.log("data:", ...a);

const binVersion = run(BIN, ["--version"]).trim().split(/\s+/).pop();
if (binVersion !== PIN) throw new Error(`${BIN} is ontosys ${binVersion}, the pin is ${PIN}`);
const commit = git("rev-parse", `${TAG}^{commit}`).trim();
const tagDate = git("log", "-1", "--format=%cI", TAG).trim();
say(`ontosys ${PIN} at ${commit.slice(0, 12)} (${tagDate})`);

// ---- builds: a folder of the repository at the tag, as a repository of one commit, built by the command line ----
const work = mkdtempSync(join(tmpdir(), "ontosys-site-"));
const AUTHOR = { GIT_AUTHOR_NAME: "ontosys.io", GIT_AUTHOR_EMAIL: "site@ontosys.io", GIT_COMMITTER_NAME: "ontosys.io", GIT_COMMITTER_EMAIL: "site@ontosys.io", GIT_AUTHOR_DATE: tagDate, GIT_COMMITTER_DATE: tagDate };
function repoOf(name, fill, message, env = AUTHOR) {
  const dir = join(work, name);
  mkdirSync(dir, { recursive: true });
  fill(dir);
  const e = { ...process.env, ...env };
  run("git", ["-C", dir, "init", "-q", "-b", "main"], { env: e });
  run("git", ["-C", dir, "add", "-A"], { env: e });
  run("git", ["-C", dir, "commit", "-q", "-m", message], { env: e });
  return dir;
}
function fromTag(path) {
  return (dir) => {
    const strip = path ? path.split("/").length : 0;
    const tar = execFileSync("git", ["-C", REPO, "archive", TAG, ...(path ? [path] : [])], { maxBuffer: 1 << 30 });
    execFileSync("tar", ["-x", "-C", dir, `--strip-components=${strip}`], { input: tar });
  };
}
function build(dir, narratives) {
  run(BIN, ["init"], { cwd: dir });
  run(BIN, ["build", ...(narratives ? ["--narratives"] : [])], { cwd: dir });
  const data = join(dir, ".ontosys/data");
  const meta = JSON.parse(readFileSync(join(data, "build-meta.json"), "utf8"));
  if (meta.ontosys_version !== PIN) throw new Error(`${dir} was built by ${meta.ontosys_version}`);
  const files = {};
  for (const n of ["graph.nt", "complexity.nt", "build.nt", "narratives.jsonl"]) if (existsSync(join(data, n))) files[n] = readFileSync(join(data, n));
  return { dir, data, meta, files };
}

// ---- SPARQL through the npm package ----
const P = `PREFIX code: <https://ontosys.io/ns/code#>
PREFIX cx: <https://ontosys.io/ns/c#>
PREFIX co: <http://codeontology.org/ontology/>
PREFIX ex: <http://example.org/code/>
PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>
`;
const ask = (files, sparql, limit) => query(files, P + sparql, limit ? { limit } : {});
const v = (t) => (t == null ? null : t.type === "literal" ? (/integer|decimal|double/.test(t.datatype) ? Number(t.value) : t.datatype.endsWith("#boolean") ? t.value === "true" : t.value) : t.value);
const local = (iri) => (iri ? iri.replace(/^.*[#/]/, "") : null);
const rows = (files, sparql) => ask(files, sparql).rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, t]) => [k, v(t)])));

// a function's file and its name within the file, from its IRI: .../file/<path>/fn/<name>
const FILE_RE = /\/file\/(.+?\.(?:rs|py|pyi|go|ts|tsx|mts|cts|js|jsx|mjs|cjs|c|h))(?:\/|$)/;
const fileOf = (iri) => (FILE_RE.exec(iri) || [])[1] || null;
const LANG = { rs: "rust", py: "python", pyi: "python", go: "go", ts: "typescript", tsx: "typescript", mts: "typescript", cts: "typescript", js: "javascript", jsx: "javascript", mjs: "javascript", cjs: "javascript", c: "c", h: "c" };
const langOf = (path) => LANG[(path || "").split(".").pop()] || null;
const GROWTH = ["O1", "OLogN", "ON", "ONLogN", "ON2", "ON3", "ONK", "OExp"];

// ======================================================================================================== self ====
say("building ontosys's own code at the tag…");
const self = build(repoOf("ontosys", fromTag(""), `ontosys ${PIN}`), true);
const S = self.files;
say(`self: graph.nt ${(S["graph.nt"].length / 1e6).toFixed(1)} MB, complexity.nt ${(S["complexity.nt"].length / 1e6).toFixed(1)} MB`);

const types = rows(S, `SELECT ?t (COUNT(?s) AS ?n) WHERE { ?s a ?t } GROUP BY ?t ORDER BY DESC(?n)`);
const preds = rows(S, `SELECT ?p (COUNT(*) AS ?n) WHERE { ?s ?p ?o } GROUP BY ?p ORDER BY DESC(?n)`);
const triples = preds.reduce((a, r) => a + r.n, 0);
// integer values by predicate: what each counting property holds across the code
const intDist = {};
for (const r of rows(S, `SELECT ?p ?v (COUNT(*) AS ?n) WHERE { ?s ?p ?v FILTER(isLiteral(?v) && datatype(?v) = xsd:integer) } GROUP BY ?p ?v`)) (intDist[r.p] ||= []).push([r.v, r.n]);
// positions (lines, columns, bytes, offsets) say where, not how much: their spread is no figure
for (const k of Object.keys(intDist)) if (/(?:Line|Column|Byte|Offset|^line|^position|variantIndex)$/.test(local(k))) delete intDist[k];
for (const k in intDist) intDist[k].sort((a, b) => a[0] - b[0]);
// one example of each predicate, with labels where the graph has them
const examples = {};
for (const r of ask(S, `SELECT ?p (SAMPLE(?s) AS ?s1) (SAMPLE(?o) AS ?o1) WHERE { ?s ?p ?o } GROUP BY ?p`).rows) examples[r.p.value] = { s: r.s1, o: r.o1 };
const typeExamples = {};
for (const r of ask(S, `SELECT ?t (SAMPLE(?s) AS ?x) WHERE { ?s a ?t } GROUP BY ?t`).rows) typeExamples[r.t.value] = r.x;

say("functions…");
const fnRows = rows(S, `SELECT ?f ?l ?cy ?cg ?fi ?fo ?lc ?ml ?mn ?st ?xc ?sc ?tld ?lo ?up ?deg ?basis ?sl ?el WHERE {
  ?f a code:AnalysedFunction ; code:cyclomatic ?cy ; code:cognitive ?cg ; code:fanIn ?fi ; code:fanOut ?fo ;
     code:loopCount ?lc ; code:maxLoopNesting ?ml ; code:maxNesting ?mn ; code:statementCount ?st ; code:externalCallCount ?xc ; code:selfCalls ?sc .
  OPTIONAL { ?f rdfs:label ?l }
  OPTIONAL { ?f code:transitiveLoopDepth ?tld }
  OPTIONAL { ?f ex:startLine ?sl } OPTIONAL { ?f ex:endLine ?el }
  OPTIONAL { ?e code:estimates ?f . OPTIONAL { ?e code:lowerClass ?lo } OPTIONAL { ?e code:upperClass ?up } OPTIONAL { ?e code:degree ?deg } OPTIONAL { ?e code:basis ?basis } }
} ORDER BY ?f`);
const fileIndex = new Map();
const fileList = [];
const fns = [];
const fnIndex = new Map();
for (const r of fnRows) {
  if (fnIndex.has(r.f)) continue; // a second estimate row would repeat a function; the graph gives one
  const path = fileOf(r.f);
  if (!path) continue;
  if (!fileIndex.has(path)) { fileIndex.set(path, fileList.length); fileList.push(path); }
  fnIndex.set(r.f, fns.length);
  const name = r.f.split(`/file/${path}/`)[1] || r.l;
  fns.push({ iri: r.f, file: fileIndex.get(path), name, label: r.l || local(r.f), sl: r.sl, el: r.el, cy: r.cy, cg: r.cg, fi: r.fi, fo: r.fo, lc: r.lc, ml: r.ml, mn: r.mn, st: r.st, xc: r.xc, sc: r.sc, tld: r.tld, lo: local(r.lo), up: local(r.up), deg: r.deg, basis: r.basis });
}
say(`${fns.length} functions in ${fileList.length} files`);

const edges = rows(S, `SELECT ?a ?b WHERE { ?a a code:AnalysedFunction ; code:calls ?b . ?b a code:AnalysedFunction }`)
  .map((r) => [fnIndex.get(r.a), fnIndex.get(r.b)]).filter(([a, b]) => a != null && b != null && a !== b);
say(`${edges.length} calls between them`);

const cycles = rows(S, `SELECT ?c ?f WHERE { ?f code:inCallCycle ?c }`);
const cycleMap = new Map();
for (const r of cycles) { if (!cycleMap.has(r.c)) cycleMap.set(r.c, []); const i = fnIndex.get(r.f); if (i != null) cycleMap.get(r.c).push(i); }
const findings = rows(S, `SELECT ?k (COUNT(*) AS ?n) WHERE { ?x a code:Finding ; code:findingKind ?k } GROUP BY ?k ORDER BY DESC(?n)`);
const blockers = rows(S, `SELECT ?r (COUNT(*) AS ?n) WHERE { ?x a code:Blocker ; code:reason ?r } GROUP BY ?r ORDER BY DESC(?n)`);
const assumptions = rows(S, `SELECT ?k (COUNT(*) AS ?n) WHERE { ?e code:assumes ?k } GROUP BY ?k ORDER BY DESC(?n)`);
const loops = rows(S, `SELECT ?b (COUNT(*) AS ?n) WHERE { ?x a code:Loop ; code:boundClass ?b } GROUP BY ?b ORDER BY DESC(?n)`);
// what the repository's documents say about its functions (narratives): mentions that link to a function
const mentioned = rows(S, `SELECT ?f (COUNT(DISTINCT ?m) AS ?n) WHERE { ?m code:mentions ?f . ?f a code:AnalysedFunction } GROUP BY ?f ORDER BY DESC(?n)`)
  .map((r) => [fnIndex.get(r.f), r.n]).filter(([i]) => i != null);

// the four folders a reader knows the code by
const area = (p) => (p.startsWith("lib/rust/src/") ? `lib/rust/src/${p.split("/")[3].replace(/\.rs$/, "")}` : p.startsWith("lib/rust/") ? `lib/rust/${p.split("/")[2]}` : p.split("/").slice(0, 2).join("/"));
const files = fileList.map((p) => ({ path: p, lang: langOf(p), area: area(p) }));
const growthUp = Object.fromEntries(GROWTH.map((g) => [g, 0]));
const growthLo = Object.fromEntries(GROWTH.map((g) => [g, 0]));
let noBound = 0;
for (const f of fns) { if (f.up) growthUp[f.up]++; else noBound++; if (f.lo) growthLo[f.lo]++; }
const pick = (key, n = 24) => [...fns.keys()].sort((a, b) => (fns[b][key] ?? -1) - (fns[a][key] ?? -1)).slice(0, n);

out("public/data/self/functions.json", {
  fields: ["file", "name", "label", "sl", "el", "cy", "cg", "fi", "fo", "lc", "ml", "mn", "st", "xc", "sc", "tld", "lo", "up", "deg", "basis"],
  rows: fns.map((f) => [f.file, f.name, f.label, f.sl, f.el, f.cy, f.cg, f.fi, f.fo, f.lc, f.ml, f.mn, f.st, f.xc, f.sc, f.tld, f.lo, f.up, f.deg, f.basis]),
});
out("public/data/self/calls.json", edges);
out("src/data/self.json", {
  version: PIN, commit, built: self.meta.timestamp, iriBase: fns[0]?.iri.split("/file/")[0] + "/file/",
  graphBytes: S["graph.nt"].length, complexityBytes: S["complexity.nt"].length, narrativesBytes: S["narratives.jsonl"]?.length || 0, triples,
  graphSha256: self.meta.graph_sha256, complexitySha256: self.meta.complexity_sha256, inputsSha256: self.meta.inputs_sha256,
  phases: self.meta.phases_ms,
  types: types.map((r) => [r.t, r.n]), predicates: preds.map((r) => [r.p, r.n]),
  files, functions: fns.length, calls: edges.length,
  growth: { upper: growthUp, lower: growthLo, noBound },
  hot: { cg: pick("cg"), cy: pick("cy"), fi: pick("fi"), fo: pick("fo"), tld: pick("tld"), st: pick("st") },
  fnBrief: Object.fromEntries([...new Set(["cg", "cy", "fi", "fo", "tld", "st"].flatMap((k) => pick(k)))].map((i) => [i, fns[i]])),
  cycles: [...cycleMap.entries()].map(([c, m]) => ({ c: local(c), m })),
  findings: findings.map((r) => [local(r.k) || r.k, r.n]),
  blockers: blockers.map((r) => [local(r.r), r.n]),
  assumptions: assumptions.map((r) => [local(r.k), r.n]),
  loops: loops.map((r) => [local(r.b), r.n]),
  mentioned: mentioned.slice(0, 40),
  intDist, examples, typeExamples,
});

// ====================================================================================================== builds ====
// the builds a visitor's browser loads and asks: small and real, each built by the command line at the pin
const BUILDS = [
  {
    id: "shop", title: "shop", fill: (dir) => { for (const f of readdirSync(join(root, "tools/fixtures/shop"))) copyFileSync(join(root, "tools/fixtures/shop", f), join(dir, f)); },
    message: "Match orders against stock", env: { ...AUTHOR, GIT_AUTHOR_NAME: "A. Writer", GIT_AUTHOR_EMAIL: "writer@example.org", GIT_COMMITTER_NAME: "A. Writer", GIT_COMMITTER_EMAIL: "writer@example.org" },
    narratives: true, sources: true,
    about: "One Python file, three functions that call each other, a README with one section and one commit: the example from the npm package's README.",
  },
  {
    id: "members", title: "five languages", fill: fromTag("cli/tests/fixtures/members"), message: `cli/tests/fixtures/members at ontosys ${PIN}`, sources: true,
    about: "The record types and their members in Go, Rust, Python, TypeScript and JavaScript, as ontosys's own tests hold them (cli/tests/fixtures/members).",
  },
  {
    id: "complexity", title: "the growth estimator", fill: fromTag("lib/rust/src/complexity"), message: `lib/rust/src/complexity at ontosys ${PIN}`,
    about: "ontosys's own complexity engine, lib/rust/src/complexity: the code that works out how a function's work grows, read by itself.",
  },
];
const builds = [];
for (const b of BUILDS) {
  say(`build ${b.id}…`);
  const r = build(repoOf(b.id, b.fill, b.message, b.env), b.narratives);
  const served = [];
  for (const [n, bytes] of Object.entries(r.files)) {
    out(`public/data/builds/${b.id}/${n}.gz`, gzipSync(bytes, { level: 9 }));
    served.push({ name: n, bytes: bytes.length, gz: statSync(join(root, `public/data/builds/${b.id}/${n}.gz`)).size, sha256: sha256(bytes) });
  }
  const c = rows(r.files, `SELECT (COUNT(DISTINCT ?f) AS ?fns) (COUNT(DISTINCT ?file) AS ?files) WHERE { { ?f a code:AnalysedFunction } UNION { ?file a co:File } }`)[0];
  const n = rows(r.files, `SELECT (COUNT(*) AS ?n) WHERE { ?s ?p ?o }`)[0].n;
  let sources = null;
  if (b.sources) {
    sources = [];
    const walk = (d) => { for (const e of readdirSync(d)) { if (e.startsWith(".")) continue; const p = join(d, e); if (statSync(p).isDirectory()) walk(p); else sources.push({ path: relative(r.dir, p), text: readFileSync(p, "utf8") }); } };
    walk(r.dir);
    sources.sort((a, b2) => a.path.localeCompare(b2.path));
  }
  // the same build in memory, through the npm package's build(files): the files the command line read (what git
  // tracks, and what it does not ignore, outside ontosys's own folder), with the project, commit and dirty flag it
  // recorded. It must give the command line's bytes, or nothing is written: the live page shows this same check
  const read = run("git", ["-C", r.dir, "ls-files", "--cached", "--others", "--exclude-standard"]).split("\n").filter((p) => p && !p.startsWith(".ontosys/"));
  const tracked = run("git", ["-C", r.dir, "ls-files"]).split("\n").filter(Boolean);
  if (read.join("\n") !== tracked.join("\n")) throw new Error(`${b.id}: the files read are not all committed, so the archive would not hold them`);
  const opts = { project: r.meta.project, commit: r.meta.git_head, dirty: r.meta.git_dirty };
  const t0 = performance.now();
  const mem = buildInMemory(Object.fromEntries(read.map((p) => [p, readFileSync(join(r.dir, p))])), opts);
  const inMemoryMs = performance.now() - t0;
  for (const n of ["graph.nt", "complexity.nt", "build.nt"]) {
    if (sha256(mem[n]) !== sha256(r.files[n])) throw new Error(`${b.id}: build(files) gave ${n} of ${mem[n].length} bytes, other than the command line's ${r.files[n].length}`);
  }
  // the files as git archives them, for the live page to unpack and build in a visitor's browser
  const tar = execFileSync("git", ["-C", r.dir, "archive", "--format=tar", "HEAD"], { maxBuffer: 1 << 30 });
  out(`public/data/builds/${b.id}/source.tar.gz`, gzipSync(tar, { level: 9 }));
  const source = { files: read.length, bytes: read.reduce((a, p) => a + statSync(join(r.dir, p)).size, 0), tar: tar.length, gz: statSync(join(root, `public/data/builds/${b.id}/source.tar.gz`)).size, ...opts, inMemoryMs: Math.round(inMemoryMs) };
  say(`  ${b.id}: build(files) equals the command line on ${read.length} files, in ${source.inMemoryMs} ms`);
  builds.push({ id: b.id, title: b.title, about: b.about, files: served, triples: n, functions: c.fns, sourceFiles: c.files, languages: r.meta.languages, built: r.meta.timestamp, graphSha256: r.meta.graph_sha256, sources, source });
}
out("src/data/builds.json", builds);

// ==================================================================================================== ontology ====
say("ontology…");
const ONTO = [
  { id: "code", file: "code.ttl", ns: "https://ontosys.io/ns/code#", title: "code", about: "Structure and complexity: functions, loops, growth estimates, calls, findings, builds." },
  { id: "narratives", file: "narratives.ttl", ns: "https://ontosys.io/ns/code#", title: "narratives", about: "The repository's own words: comments, documents by section, commits, tags, people as hashes, and the mentions that link them to the code." },
  { id: "c", file: "c.ttl", ns: "https://ontosys.io/ns/c#", title: "c", about: "What C adds: source files, headers, macros and the preprocessor." },
  { id: "structure", file: "structure.ttl", ns: "http://example.org/code/", title: "structure", about: "The structural layer shared with CodeOntology: files, modules, types, members, parameters, imports." },
];
const RDF = "http://www.w3.org/1999/02/22-rdf-syntax-ns#", RDFS = "http://www.w3.org/2000/01/rdf-schema#", OWL = "http://www.w3.org/2002/07/owl#", SH = "http://www.w3.org/ns/shacl#";
const KINDS = { [`${OWL}Class`]: "class", [`${OWL}ObjectProperty`]: "object property", [`${OWL}DatatypeProperty`]: "datatype property", [`${OWL}AnnotationProperty`]: "annotation property", [`${OWL}NamedIndividual`]: "individual", [`${RDF}Property`]: "property" };
const terms = [];
const shapes = [];
for (const o of ONTO) {
  const text = show(`lib/rust/ontology/${o.file}`);
  out(`public/ns/${o.file}`, text);
  const quads = new Parser({ baseIRI: o.ns }).parse(text);
  const ontoIri = quads.find((q) => q.predicate.value === `${RDF}type` && q.object.value === `${OWL}Ontology`)?.subject.value;
  o.iri = ontoIri || null;
  o.version = quads.find((q) => q.subject.value === ontoIri && q.predicate.value === `${OWL}versionInfo`)?.object.value || null;
  const prefixes = {};
  for (const m of text.matchAll(/^@prefix\s+(\w*):\s+<([^>]+)>/gm)) prefixes[m[1]] = m[2];
  // the section each term is declared in: the comment rule above it in the file
  const lines = text.split("\n");
  const sectionAt = [];
  let sec = null;
  for (const l of lines) { const m = /^#\s*-{2,}\s*(.+?)\s*-*\s*$/.exec(l); if (m) sec = m[1]; sectionAt.push(sec); }
  const curie = (iri) => { for (const [p, ns] of Object.entries(prefixes)) if (iri.startsWith(ns) && /^[\w-]+$/.test(iri.slice(ns.length))) return `${p}:${iri.slice(ns.length)}`; return null; };
  const lineOf = (iri) => {
    const c = curie(iri);
    const i = lines.findIndex((l) => (c && (l.startsWith(`${c} `) || l === c)) || l.startsWith(`<${iri}>`));
    return i;
  };
  const by = new Map();
  for (const q of quads) { if (q.subject.termType !== "NamedNode") continue; if (!by.has(q.subject.value)) by.set(q.subject.value, []); by.get(q.subject.value).push(q); }
  const objs = (qs, p) => qs.filter((q) => q.predicate.value === p).map((q) => q.object);
  for (const [iri, qs] of by) {
    const kinds = objs(qs, `${RDF}type`).map((t) => KINDS[t.value]).filter(Boolean);
    if (!kinds.length) continue;
    const line = lineOf(iri);
    const lit = (p) => objs(qs, p).map((t) => t.value)[0] || null;
    const iris = (p) => objs(qs, p).filter((t) => t.termType === "NamedNode").map((t) => t.value);
    const typesOf = objs(qs, `${RDF}type`).map((t) => t.value).filter((t) => !KINDS[t]);
    terms.push({
      iri, curie: curie(iri), local: local(iri), onto: o.id, kind: kinds.includes("individual") ? "individual" : kinds[0], label: lit(`${RDFS}label`), comment: lit(`${RDFS}comment`),
      range: iris(`${RDFS}range`), domain: iris(`${RDFS}domain`), subClassOf: iris(`${RDFS}subClassOf`), subPropertyOf: iris(`${RDFS}subPropertyOf`),
      inverseOf: iris(`${OWL}inverseOf`), typeOf: typesOf, section: line >= 0 ? sectionAt[line] : null, line: line + 1, version: lit(`${OWL}versionInfo`),
    });
  }
  // the shapes that judge: sh:NodeShape with its target and each property's constraints
  const bnodes = new Map();
  for (const q of quads) { const k = q.subject.value; if (!bnodes.has(k)) bnodes.set(k, []); bnodes.get(k).push(q); }
  const listOf = (node) => { const outL = []; let n = node; while (n && n.value !== `${RDF}nil`) { const qs = bnodes.get(n.value) || []; const f = qs.find((q) => q.predicate.value === `${RDF}first`); if (!f) break; outL.push(f.object.value); n = (qs.find((q) => q.predicate.value === `${RDF}rest`) || {}).object; } return outL; };
  for (const [s, qs] of bnodes) {
    if (!qs.some((q) => q.predicate.value === `${RDF}type` && q.object.value === `${SH}NodeShape`)) continue;
    const all = (q2, p) => q2.filter((q) => q.predicate.value === `${SH}${p}`).map((q) => q.object);
    // a property shape: how many values, of what kind, within which limits
    const propOf = (node) => {
      const pq = bnodes.get(node.value) || [];
      const g = (p) => all(pq, p)[0];
      const num = (p) => (g(p) ? Number(g(p).value) : null);
      return {
        path: g("path")?.value, min: num("minCount"), max: num("maxCount"), datatype: g("datatype")?.value || null, class: g("class")?.value || null,
        in: g("in") ? listOf(g("in")) : null, pattern: g("pattern")?.value || null, nodeKind: g("nodeKind")?.value || null,
        minInclusive: num("minInclusive"), maxInclusive: num("maxInclusive"), minExclusive: num("minExclusive"), maxExclusive: num("maxExclusive"),
        minLength: num("minLength"), maxLength: num("maxLength"),
      };
    };
    const props = all(qs, "property").map(propOf);
    // sh:or: a list of shapes, of which a node must meet at least one; each alternative here is its property shapes
    const or = all(qs, "or").map((l) => listOf(l).map((alt) => all(bnodes.get(alt) || [], "property").map(propOf)));
    shapes.push({
      iri: s, onto: o.id, props, or,
      target: all(qs, "targetClass").map((t) => t.value), subjectsOf: all(qs, "targetSubjectsOf").map((t) => t.value),
      objectsOf: all(qs, "targetObjectsOf").map((t) => t.value), targetNode: all(qs, "targetNode").map((t) => t.value),
    });
  }
}
out("public/ns/narratives.jsonld", show("lib/rust/ontology/narratives.context.jsonld"));
out("src/data/vocab.json", { ontologies: ONTO.map(({ fill, ...o }) => o), terms, shapes });
say(`${terms.length} terms, ${shapes.length} shapes`);

// ====================================================================================================== catalog ====
say("cost catalog…");
const catText = show("lib/rust/ontology/cost-catalog.ttl");
out("public/ns/cost-catalog.ttl", catText);
const cat = new Parser().parse(catText);
const entries = new Map();
for (const q of cat) { if (q.subject.termType !== "BlankNode") continue; if (!entries.has(q.subject.value)) entries.set(q.subject.value, {}); const e = entries.get(q.subject.value); const k = local(q.predicate.value); const val = q.object.termType === "NamedNode" ? local(q.object.value) : q.object.value; if (k === "type") continue; if (e[k] === undefined) e[k] = val; else e[k] = [].concat(e[k], val); }
const catalog = [...entries.values()].filter((e) => e.operation);
out("src/data/catalog.json", { version: (/owl:versionInfo\s+"([^"]+)"/.exec(catText) || [])[1], header: catText.split("\n").filter((l) => l.startsWith("#")).map((l) => l.replace(/^#\s?/, "")).join("\n"), entries: catalog });
say(`${catalog.length} catalog entries`);

// ========================================================================================================= docs ====
say("docs, changelog, the command line…");
for (const [from, to] of [["README.md", "README"], ["ONTOSYS.CLI.md", "CLI"], ["ONTOSYS.SERVE.md", "SERVE"], ["ONTOSYS.LIB.md", "LIB"], ["lib/js/README.md", "JS"], ["lib/rust/CHANGELOG.md", "CHANGELOG"]]) out(`src/data/docs/${to}.md`, show(from));
// the accuracy table from the README, row for row
const readme = show("README.md");
const acc = [];
for (const l of readme.split("\n")) { const m = /^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([\d,]+)\s*\|\s*([^|]+?)\s*\|$/.exec(l); if (m) acc.push({ language: m[1], against: m[2].replace(/`/g, ""), edges: Number(m[3].replace(/,/g, "")), disagreements: m[4] }); }
const accNote = (/^¹\s*(.+)$/m.exec(readme) || [])[1] || null;
// releases: the changelog's sections, dated by their tags
const tagDates = Object.fromEntries(git("for-each-ref", "refs/tags", "--format=%(refname:short) %(creatordate:iso-strict)").trim().split("\n").map((l) => l.split(" ")));
const releases = [];
let cur = null;
for (const l of show("lib/rust/CHANGELOG.md").split("\n")) {
  const m = /^## (\S+)(?:\s+—\s+(.+))?$/.exec(l);
  if (m) { cur = { version: m[1], title: m[2] || null, date: tagDates[`v${m[1]}`] || tagDates[`v${m[1].replace(/\.0$/, "")}`] || null, body: "" }; releases.push(cur); continue; }
  if (cur) cur.body += l + "\n";
}
for (const r of releases) r.body = r.body.trim();
const tags = Object.entries(tagDates).map(([t, d]) => ({ tag: t, date: d, commits: Number(git("rev-list", "--count", t).trim()) })).sort((a, b) => a.date.localeCompare(b.date));
out("src/data/changes.json", { releases, tags });
// the command line's own help, command by command
const top = run(BIN, ["--help"]);
const cmds = [...top.matchAll(/^ {2}(\w+)\s{2,}(.+)$/gm)].map((m) => ({ name: m[1], about: m[2] })).filter((c) => c.name !== "help");
for (const c of cmds) c.help = run(BIN, [c.name, "--help"]);
out("src/data/cli.json", { version: PIN, help: top, commands: cmds });
// the explorer's own screenshots, as the repository keeps them
for (const f of git("ls-tree", "--name-only", TAG, "web/screenshots/").trim().split("\n")) {
  const bytes = execFileSync("git", ["-C", REPO, "show", `${TAG}:${f}`], { maxBuffer: 1 << 28 });
  out(`public/explorer/${f.split("/").pop()}`, bytes);
}
// the relay (examples/live, from ontosys 0.22.4): /live/ points to it only when the tag carries it
const relay = (() => { try { run("git", ["-C", REPO, "cat-file", "-e", `${TAG}:examples/live/server.mjs`], { stdio: ["ignore", "pipe", "ignore"] }); return "examples/live"; } catch { return null; } })();
out("src/data/pin.json", { version: PIN, tag: TAG, relay, commit, date: tagDate, wasm: { bytes: readFileSync(join(root, "node_modules/ontosys/pkg/ontosys_bg.wasm")).length, sha256: sha256(readFileSync(join(root, "node_modules/ontosys/pkg/ontosys_bg.wasm"))) }, accuracy: acc, accuracyNote: accNote, catalogVersion: (/owl:versionInfo\s+"([^"]+)"/.exec(catText) || [])[1], cliVersion: binVersion });
say("done:", work);
