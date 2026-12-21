// /graph/: ontosys's own repository at the pin, read by ontosys. Everything here comes from the self build that
// tools/data.mjs made (src/data/self.json, public/data/self/*.json); this module only arranges it: it lays out the
// folder graphs and the arc diagram once, here, so the browser draws and never computes a layout, and it writes the
// compact summary the page's scripts import (src/data/gen/graph.json). The full table of functions and calls is
// fetched by the browser only when a folder or a function is opened.
import { esc, fmt, mb, meta, page, PIN, SITE, GROWTH } from "../site.mjs";

// the questions tools/data.mjs asked of the self build, as it asked them (shown on the page, under "How")
const ASKED = [
  ["Every analysed function, with its measures and growth estimate", `SELECT ?f ?l ?cy ?cg ?fi ?fo ?lc ?ml ?mn ?st ?xc ?sc ?tld ?lo ?up ?deg ?basis ?sl ?el WHERE {
  ?f a code:AnalysedFunction ; code:cyclomatic ?cy ; code:cognitive ?cg ; code:fanIn ?fi ; code:fanOut ?fo ;
     code:loopCount ?lc ; code:maxLoopNesting ?ml ; code:maxNesting ?mn ; code:statementCount ?st ;
     code:externalCallCount ?xc ; code:selfCalls ?sc .
  OPTIONAL { ?f rdfs:label ?l }
  OPTIONAL { ?f code:transitiveLoopDepth ?tld }
  OPTIONAL { ?f ex:startLine ?sl } OPTIONAL { ?f ex:endLine ?el }
  OPTIONAL { ?e code:estimates ?f . OPTIONAL { ?e code:lowerClass ?lo } OPTIONAL { ?e code:upperClass ?up }
             OPTIONAL { ?e code:degree ?deg } OPTIONAL { ?e code:basis ?basis } }
} ORDER BY ?f`],
  ["Every call from one of them to another", `SELECT ?a ?b WHERE { ?a a code:AnalysedFunction ; code:calls ?b . ?b a code:AnalysedFunction }`],
  ["The call cycles", `SELECT ?c ?f WHERE { ?f code:inCallCycle ?c }`],
  ["Why upper bounds are missing", `SELECT ?r (COUNT(*) AS ?n) WHERE { ?x a code:Blocker ; code:reason ?r } GROUP BY ?r ORDER BY DESC(?n)`],
  ["What the bounds assume", `SELECT ?k (COUNT(*) AS ?n) WHERE { ?e code:assumes ?k } GROUP BY ?k ORDER BY DESC(?n)`],
  ["How each loop is bounded", `SELECT ?b (COUNT(*) AS ?n) WHERE { ?x a code:Loop ; code:boundClass ?b } GROUP BY ?b ORDER BY DESC(?n)`],
  ["The findings", `SELECT ?k (COUNT(*) AS ?n) WHERE { ?x a code:Finding ; code:findingKind ?k } GROUP BY ?k ORDER BY DESC(?n)`],
];

const short = (a) => a.replace(/^lib\/rust\/src\//, "");

// a connected, dense part of a folder's call graph: start at the function with the most calls inside the folder, then
// keep adding the one with the most calls into what is already chosen; a new piece starts when one runs out
function pickDense(mine, inner, K, weight) {
  const nb = new Map(mine.map((i) => [i, new Set()]));
  for (const [x, y] of inner) { if (x === y) continue; nb.get(x).add(y); nb.get(y).add(x); }
  const deg = (i) => nb.get(i).size;
  const chosen = new Set(), link = new Map();
  while (chosen.size < Math.min(K, mine.length)) {
    let best = null, bl = -1;
    for (const [i, l] of link) if (l > bl || (l === bl && (deg(i) > deg(best) || (deg(i) === deg(best) && i < best)))) { best = i; bl = l; }
    if (best == null) {
      const rest = mine.filter((i) => !chosen.has(i)).sort((p, q) => deg(q) - deg(p) || weight(q) - weight(p) || p - q);
      if (!rest.length || (!deg(rest[0]) && chosen.size >= 12)) break;
      best = rest[0];
    }
    chosen.add(best); link.delete(best);
    for (const j of nb.get(best)) if (!chosen.has(j)) link.set(j, (link.get(j) || 0) + 1);
  }
  return [...chosen];
}

// a force layout (Fruchterman and Reingold, with a pull to the centre), seeded on a spiral so every build draws the
// same picture; then nodes too close are pushed apart
function forceLayout(n, edges, W, H, iters = 600) {
  if (!n) return [];
  if (n === 1) return [[W / 2, H / 2]];
  const P = Array.from({ length: n }, (_, i) => { const r = Math.sqrt((i + 0.5) / n) * Math.min(W, H) * 0.42; const a = i * 2.399963; return [W / 2 + r * Math.cos(a) * 1.3, H / 2 + r * Math.sin(a)]; });
  const k = Math.sqrt((W * H) / n) * 0.62;
  let t = Math.min(W, H) / 5;
  for (let it = 0; it < iters; it++) {
    const D = P.map(() => [0, 0]);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const dx = P[i][0] - P[j][0], dy = P[i][1] - P[j][1];
      const d = Math.max(1, Math.hypot(dx, dy)), f = (k * k) / d;
      D[i][0] += (dx / d) * f; D[i][1] += (dy / d) * f; D[j][0] -= (dx / d) * f; D[j][1] -= (dy / d) * f;
    }
    for (const [a, b] of edges) {
      const dx = P[a][0] - P[b][0], dy = P[a][1] - P[b][1];
      const d = Math.max(1, Math.hypot(dx, dy)), f = (d * d) / k;
      D[a][0] -= (dx / d) * f; D[a][1] -= (dy / d) * f; D[b][0] += (dx / d) * f; D[b][1] += (dy / d) * f;
    }
    for (let i = 0; i < n; i++) {
      const gx = (P[i][0] - W / 2) / (W / 2), gy = (P[i][1] - H / 2) / (H / 2);
      D[i][0] -= gx * k * 2.2; D[i][1] -= gy * k * 2.2;
      const len = Math.max(0.01, Math.hypot(D[i][0], D[i][1]));
      P[i][0] += (D[i][0] / len) * Math.min(len, t); P[i][1] += (D[i][1] / len) * Math.min(len, t);
    }
    t = Math.max(0.4, t * 0.988);
  }
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const mx = 80, my = 26;
  const sy = (H - 2 * my) / Math.max(1, y1 - y0), s = Math.min((W - 2 * mx) / Math.max(1, x1 - x0), sy * 1.6), sv = Math.min(sy, s);
  const ox = (W - (x1 - x0) * s) / 2, oy = (H - (y1 - y0) * sv) / 2;
  const Q = P.map(([x, y]) => [ox + (x - x0) * s, oy + (y - y0) * sv]);
  for (let it = 0; it < 80; it++) {
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const dx = Q[j][0] - Q[i][0], dy = Q[j][1] - Q[i][1], d = Math.hypot(dx, dy) || 0.01;
      if (d >= 20) continue;
      const m = (20 - d) / 2, ux = d > 0.02 ? dx / d : 1, uy = d > 0.02 ? dy / d : 0;
      Q[i][0] -= ux * m; Q[i][1] -= uy * m; Q[j][0] += ux * m; Q[j][1] += uy * m;
    }
    for (const q of Q) { q[0] = Math.max(16, Math.min(W - 16, q[0])); q[1] = Math.max(14, Math.min(H - 14, q[1])); }
  }
  return Q.map(([x, y]) => [Math.round(x), Math.round(y)]);
}

// an order of the folders that keeps folders that call each other close (shorter arcs): a local search that moves one
// folder at a time while the sum of calls × distance falls
function arcOrder(n, flows, size) {
  const linked = new Set(flows.flatMap(([a, b]) => [a, b]));
  let order = [...Array(n).keys()].filter((i) => linked.has(i)).sort((a, b) => size[b] - size[a]);
  const rest = [...Array(n).keys()].filter((i) => !linked.has(i)).sort((a, b) => size[b] - size[a]);
  const cost = (o) => { const pos = new Map(o.map((v, i) => [v, i])); return flows.reduce((s, [a, b, w]) => s + w * Math.abs(pos.get(a) - pos.get(b)), 0); };
  let best = cost(order), improved = true, rounds = 0;
  while (improved && rounds++ < 60) {
    improved = false;
    for (let i = 0; i < order.length; i++) for (let j = 0; j < order.length; j++) {
      if (i === j) continue;
      const o = order.slice(); const [v] = o.splice(i, 1); o.splice(j, 0, v);
      const c = cost(o);
      if (c < best) { best = c; order = o; improved = true; }
    }
  }
  return [...order, ...rest];
}

export default function graphPage(ctx) {
  const { self, functions, calls, areas, vocab } = ctx;
  const F = Object.fromEntries(functions.fields.map((k, i) => [k, i]));
  const R = functions.rows;
  const N = R.length;
  const ins = R.map(() => []), outs = R.map(() => []);
  for (const [a, b] of calls) { outs[a].push(b); ins[b].push(a); }
  const deg = (i) => ins[i].length + outs[i].length;

  // ---- folders, files ----
  const areaList = areas.areas;
  const areaIx = new Map(areaList.map((a, i) => [a.area, i]));
  const fileArea = self.files.map((f) => areaIx.get(f.area));
  const fnArea = R.map((r) => fileArea[r[F.file]]);
  const ORDER = GROWTH.map(([g]) => g);
  const fileStats = self.files.map((f) => ({ fns: 0, worst: -1, cg: 0 }));
  R.forEach((r) => { const s = fileStats[r[F.file]]; s.fns++; s.cg += r[F.cg] || 0; const u = ORDER.indexOf(r[F.up]); if (u > s.worst) s.worst = u; });
  const files = self.files.map((f, i) => [f.path, fileArea[i], f.lang, fileStats[i].fns, fileStats[i].worst >= 0 ? ORDER[fileStats[i].worst] : null, fileStats[i].cg]);
  const flows = areas.flows.map(([a, b, n]) => [areaIx.get(a), areaIx.get(b), n]);
  const order = arcOrder(areaList.length, flows, areaList.map((a) => a.fns));

  // ---- a mini call graph per folder: its most connected functions, laid out here ----
  const LW = 640, LH = 420, K = 44;
  const layouts = areaList.map((a, ai) => {
    const mine = [];
    for (let i = 0; i < N; i++) if (fnArea[i] === ai) mine.push(i);
    const inner = calls.filter(([x, y]) => fnArea[x] === ai && fnArea[y] === ai);
    const pick = pickDense(mine, inner, K, (i) => R[i][F.cg] || 0);
    const local = new Map(pick.map((v, k) => [v, k]));
    const es = [];
    for (const [x, y] of calls) if (local.has(x) && local.has(y)) es.push([local.get(x), local.get(y)]);
    const pos = forceLayout(pick.length, es, LW, LH);
    return { n: mine.length, shown: pick.map((v, k) => [v, pos[k][0], pos[k][1]]) };
  });

  // ---- the tour: from the most-called function outward, each step to the unvisited neighbour with the most calls ----
  const start = [...R.keys()].sort((a, b) => ins[b].length - ins[a].length || a - b)[0];
  const tour = [start];
  const seen = new Set(tour);
  while (tour.length < 10) {
    const cur = tour[tour.length - 1];
    const next = [...new Set([...ins[cur], ...outs[cur]])].filter((j) => !seen.has(j)).sort((a, b) => deg(b) - deg(a) || a - b)[0];
    if (next == null) break;
    tour.push(next); seen.add(next);
  }
  const SIDE = 12;
  const rank = (list, force) => { const s = [...list].sort((a, b) => deg(b) - deg(a) || (R[a][F.label] < R[b][F.label] ? -1 : 1)); if (force != null && s.includes(force)) { s.splice(s.indexOf(force), 1); s.unshift(force); } return s; };
  const tourStops = tour.map((i, k) => {
    const nx = tour[k + 1];
    return { i, ins: rank(ins[i], nx).slice(0, SIDE), outs: rank(outs[i], nx).slice(0, SIDE), nIn: ins[i].length, nOut: outs[i].length };
  });

  // ---- the hot lists, the cycles ----
  const top = (key, n = 15) => [...R.keys()].filter((i) => R[i][F[key]] != null).sort((a, b) => R[b][F[key]] - R[a][F[key]] || (R[b][F.cg] || 0) - (R[a][F.cg] || 0) || a - b).slice(0, n);
  const hot = { cg: top("cg"), fi: top("fi"), tld: top("tld"), fo: top("fo") };
  const cycles = self.cycles.map((c) => {
    const m = c.m;
    const set = new Set(m);
    const e = calls.filter(([a, b]) => set.has(a) && set.has(b)).map(([a, b]) => [m.indexOf(a), m.indexOf(b)]);
    return { m, e, area: fnArea[m[0]] };
  }).sort((p, q) => q.m.length - p.m.length || p.area - q.area);

  // ---- the rows the page needs before the full table arrives ----
  const need = new Set([...Object.values(hot).flat(), ...cycles.flatMap((c) => c.m), ...tourStops.flatMap((s) => [s.i, ...s.ins, ...s.outs])]);
  const brief = Object.fromEntries([...need].sort((a, b) => a - b).map((i) => [i, R[i]]));

  // ---- the vocabulary's own words for each term the page names ----
  const term = (local) => { const t = vocab.terms.find((x) => x.local === local && x.onto === "code") || vocab.terms.find((x) => x.local === local); return t ? [t.label || local, t.comment || ""] : [local, ""]; };
  const words = (list) => list.map(([k, n]) => [k, n, ...term(k)]);
  const METRIC = { cy: "cyclomatic", cg: "cognitive", fi: "fanIn", fo: "fanOut", lc: "loopCount", ml: "maxLoopNesting", mn: "maxNesting", st: "statementCount", xc: "externalCallCount", sc: "selfCalls", tld: "transitiveLoopDepth", lo: "lowerClass", up: "upperClass", deg: "degree", basis: "basis" };
  const terms = Object.fromEntries(Object.entries(METRIC).map(([k, t]) => [k, [t, ...term(t)]]));
  for (const t of ["CallCycle", "calls", "GrowthEstimate", "Blocker", "Loop", "Finding"]) terms[t] = [t, ...term(t)];

  const findingsTotal = self.findings.reduce((s, [, n]) => s + n, 0);
  const ntBytes = self.graphBytes + self.complexityBytes;
  const analysed = (self.types.find(([t]) => t.endsWith("#AnalysedFunction")) || [])[1];
  const fanInMax = ins[start].length;

  ctx.gen("graph", {
    pin: { version: PIN.version, tag: PIN.tag, commit: PIN.commit, repo: SITE.repo },
    counts: { functions: N, files: self.files.length, calls: calls.length, triples: self.triples, ntBytes, cycles: self.cycles.length, findings: findingsTotal },
    areas: areaList.map((a) => ({ ...a, short: short(a.area) })),
    order, flows, files, layouts, layoutBox: [LW, LH],
    tour: tourStops, hot, cycles, brief, fields: functions.fields,
    growth: self.growth,
    why: { blockers: words(self.blockers), loops: words(self.loops), assumptions: words(self.assumptions), findings: words(self.findings) },
    phases: self.phases,
    mentioned: Object.fromEntries(self.mentioned),
    terms,
  });

  // ---- the page ----
  const startRow = R[start];
  const statsRow = [
    [fmt(N), "functions"], [fmt(self.files.length), "files"], [fmt(calls.length), "calls between them"],
    [fmt(self.triples), "triples"], [mb(ntBytes), "of N-Triples"], [fmt(self.cycles.length), "call cycles"], [fmt(findingsTotal), "findings"],
  ];
  const hotList = (key, title, termName, unit, about) => `<div class="gh-col">
      <h3><a href="/ns/code/#${termName}">${esc(title)}</a></h3>
      <p class="note">${about}</p>
      <ol class="gh-list" data-key="${key}">${hot[key].slice(0, 12).map((i, k) => { const r = R[i]; const f = self.files[r[F.file]]; return `<li><a href="#fn=${i}" data-fn="${i}"><span class="gh-rank">${k + 1}</span><span class="gh-name"><code>${esc(r[F.label])}</code><small>${esc(f.path)}:${r[F.sl]}</small></span><span class="gh-v num" title="${esc(unit)}">${fmt(r[F[key]])}</span><span class="gh-bar" data-w="${((r[F[key]] / R[hot[key][0]][F[key]]) * 100).toFixed(1)}"></span></a></li>`; }).join("")}</ol>
    </div>`;

  const body = `
<header class="page-head graph-head">
  <p class="kicker">ontosys ${esc(PIN.version)} · its own repository at <a href="${SITE.repo}/tree/${esc(PIN.tag)}" rel="noopener">${esc(PIN.tag)}</a> · built by its own command line</p>
  <h1>ontosys, read by itself</h1>
  <p class="lede">Every function in ontosys's own code, what it calls and what calls it, how complex it is and how its work grows, as ontosys states it. Start with the folders, open one, then follow the calls from function to function.</p>
  <div class="stats gstats">${statsRow.map(([b, s]) => `<div class="stat"><b>${b}</b><span>${s}</span></div>`).join("")}</div>
  <div class="cols2 g-how">
    <div>
      <p>What was built, and how: the repository <a href="${SITE.repo}" rel="noopener">styk-tv/ontosys</a> at the tag ${esc(PIN.tag)} (commit <a href="${SITE.repo}/commit/${esc(PIN.commit)}" rel="noopener"><code>${esc(PIN.commit.slice(0, 12))}</code></a>), taken with <code>git archive</code> so that only tracked files are in it, committed as a repository of one commit, then read by ontosys ${esc(PIN.version)}'s own command line with <code>ontosys init</code> and <code>ontosys build --narratives</code>. The build wrote <code>graph.nt</code> (${mb(self.graphBytes)}), <code>complexity.nt</code> (${mb(self.complexityBytes)}), <code>build.nt</code> and the narratives (${mb(self.narrativesBytes)}); asked together, they hold ${fmt(self.triples)} triples. Every number on this page was then asked of those files in SPARQL through the npm package <code>ontosys@${esc(PIN.version)}</code>, the same WebAssembly the <a href="/query/">query page</a> runs in your browser, when this site was built.</p>
      <p class="note">The graph types ${analysed ? fmt(analysed) : "its"} functions as analysed; the ${fmt(N)} here are those with every measure below and a source file in their address. A call here is one function calling another inside the repository; calls that leave it (to the standard library, to crates) are in the graph but not drawn.</p>
    </div>
    <div>
      <figure class="g-phases" id="g-phases"><figcaption class="pane-h">The build, phase by phase</figcaption><div id="g-phases-svg"></div></figure>
      <details class="g-asked"><summary>The questions asked of the build</summary>
        ${ASKED.map(([t, q]) => `<p class="note">${esc(t)}</p><pre><code>${esc(q)}</code></pre>`).join("")}
        <p class="note">graph.nt SHA-256 <code>${esc(self.graphSha256.slice(0, 16))}…</code> · complexity.nt <code>${esc(self.complexitySha256.slice(0, 16))}…</code> · inputs <code>${esc(self.inputsSha256.slice(0, 16))}…</code></p>
      </details>
    </div>
  </div>
</header>

<section class="sec" id="folders" aria-labelledby="folders-h">
  <h2 id="folders-h">The folders, and the calls between them</h2>
  <p>${fmt(areaList.length)} folders. On the left each is as large as the functions in it, cut into its files, and coloured by the worst growth any of them states. On the right, the same folders in a column, and an arc for every pair that call each other, as thick as the calls, flowing from caller to callee. Point at a folder to see its calls in and out; open it to see its functions.</p>
  <figure class="scene g-folders" id="g-folders">
    <div class="g-fold-grid"><div class="g-tm" id="g-tm"></div><div class="g-arcs" id="g-arcs"></div></div>
    <div class="scene-cap" id="g-fold-cap" aria-live="polite">Point at a folder, or focus one with the keyboard, to see its calls in and out.</div>
  </figure>
</section>

<section class="sec" id="explore" aria-labelledby="explore-h">
  <h2 id="explore-h">Follow the calls</h2>
  <p>A folder opens as a table of its functions and a small graph of the ones that call each other most. A function opens as its neighbourhood: what calls it on the left, what it calls on the right. Click any of them to move there. Until you choose, a tour walks from the most-called function in ontosys, <code>${esc(startRow[F.label])}</code> (${fmt(fanInMax)} callers), outward, each step to the neighbour with the most calls it has not visited.</p>
  <div class="gx" id="gx">
    <nav class="gx-trail" id="gx-trail" aria-label="Where you have been"></nav>
    <div class="gx-body" id="gx-body"><p class="note">The tour starts when this comes into view.</p></div>
  </div>
</section>

<section class="sec" id="hotspots" aria-labelledby="hot-h">
  <h2 id="hot-h">Hotspots</h2>
  <p>The functions that stand out on three measures. Cognitive complexity counts the breaks in straight-line reading and how deeply they nest; fan-in counts the distinct functions that call one; transitive loop depth counts loops through calls, so a loop that calls a function that loops counts two. Each row opens the function.</p>
  <div class="cols3 gh">
    ${hotList("cg", "Most complex to read", "cognitive", "cognitive complexity", "By cognitive complexity.")}
    ${hotList("fi", "Most called", "fanIn", "fan-in", "By fan-in: distinct callers in the repository.")}
    ${hotList("tld", "Deepest loops through calls", "transitiveLoopDepth", "transitive loop depth", "By transitive loop depth. Absent for recursion, cycles and indirect calls.")}
  </div>
</section>

<section class="sec" id="growth" aria-labelledby="growth-h">
  <h2 id="growth-h">How ontosys's own work grows, and why it often will not say</h2>
  <p>Every function gets a lower bound: the work that runs on every path. An upper bound, the worst case, is stated only when nothing in the body is unknown. In ontosys's own code ${fmt(N - self.growth.noBound)} of ${fmt(N)} functions state one (${(((N - self.growth.noBound) / N) * 100).toFixed(0)}%). The graph says what stopped the rest, what the stated bounds assume, how each loop is bounded, and which shapes are worth a look. Every term links to its entry in the vocabulary.</p>
  <figure class="scene g-gcls" id="g-gcls"><div id="g-gcls-svg"></div><div class="scene-cap" id="g-gcls-cap">Point at a class to see its count. Upper bounds are stated by ${fmt(N - self.growth.noBound)} functions; the grey is the ${fmt(self.growth.noBound)} that state none.</div></figure>
  <div class="g-why">
    <figure class="g-why-card" id="g-why-blockers"><figcaption><a href="/ns/code/#Blocker">What stops an upper bound</a> <small>blockers, each one construct in one function</small></figcaption></figure>
    <figure class="g-why-card" id="g-why-loops"><figcaption><a href="/ns/code/#Loop">How each loop is bounded</a> <small>${fmt(self.loops.reduce((s, [, n]) => s + n, 0))} loops, by bound class</small></figcaption></figure>
    <figure class="g-why-card" id="g-why-assumptions"><figcaption><a href="/ns/code/#assumes">What the bounds assume</a> <small>assumptions, counted per estimate</small></figcaption></figure>
    <figure class="g-why-card" id="g-why-findings"><figcaption><a href="/ns/code/#Finding">Shapes worth a look</a> <small>${fmt(findingsTotal)} findings, by kind</small></figcaption></figure>
  </div>
</section>

<section class="sec" id="cycles" aria-labelledby="cycles-h">
  <h2 id="cycles-h">The call cycles</h2>
  <p>A <a href="/ns/code/#CallCycle">call cycle</a> is a group of functions that reach each other through calls: recursion through other functions. ontosys's own code has ${fmt(self.cycles.length)}, holding ${fmt(self.cycles.reduce((s, c) => s + c.m.length, 0))} functions. Each ring draws one, with the calls between its members; a function in a cycle gets no transitive loop depth and no upper bound (<a href="/ns/code/#CyclicCall"><code>CyclicCall</code></a>). Click a function to open it.</p>
  <div class="g-cycles" id="g-cycles"></div>
</section>`;

  return [{
    path: "graph/index.html",
    priority: 0.9,
    llms: { title: "ontosys, read by itself", about: `ontosys's own repository at ${PIN.tag} as a graph: ${fmt(N)} functions in ${fmt(self.files.length)} files and ${fmt(calls.length)} calls between them, by folder, with every function's measures, growth estimate, hotspots and call cycles.` },
    html: page({
      section: "graph",
      head: meta({ title: `ontosys, read by itself: ${fmt(N)} functions, ${fmt(calls.length)} calls`, description: `ontosys ${PIN.version}'s own code as a graph, built by its own command line: ${fmt(N)} functions in ${fmt(self.files.length)} files, ${fmt(calls.length)} calls, ${fmt(self.triples)} triples. Folders, calls between them, every function's neighbourhood, hotspots, growth and call cycles.`, path: "/graph/" }),
      scripts: ["/src/graph/graph.js"],
      body,
    }),
  }];
}
