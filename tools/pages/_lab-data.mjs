// The lab's record, asked at build time of the builds the site serves (through the npm package, the same WebAssembly the
// browser runs): a handful of whole tables of the complexity build, read into the examples each place draws. The
// browser asks again, live, the questions that prove what a figure shows (src/lab/*.js).
import { ask, PREFIXES } from "../ask.mjs";

const C = "https://ontosys.io/ns/code#";
const local = (iri) => (iri ? iri.replace(/^.*[#/]/, "") : null);
const val = (t) => (t ? t.value : null);
const num = (t) => (t ? Number(t.value) : null);
function table(build, q) {
  const r = ask(build, PREFIXES + q);
  return r.rows;
}

// a function's name as a person reads it: `of~inherent-for-Facts` is Facts::of
export function display(iri, label) {
  const m = /\/fn\/([^/]+)$/.exec(iri || "");
  const tail = m ? m[1] : label;
  const inh = /^(.+)~inherent-for-(.+)$/.exec(tail);
  if (inh) return `${inh[2]}::${inh[1]}`;
  const tr = /^(.+)~(.+)-for-(.+)$/.exec(tail);
  if (tr) return `${tr[3]}::${tr[1]}`;
  return label || tail;
}

export function labData({ vocab, self, pin }) {
  const term = (id) => vocab.terms.find((t) => t.iri === C + id) || {};
  const src = (file, line) => `https://github.com/styk-tv/ontosys/blob/${pin.tag}/lib/rust/src/complexity/${file}${line ? `#L${line}` : ""}`;

  // ---- the complexity build, whole tables ----
  const fnRows = table("complexity", `SELECT ?f ?name ?file ?line ?end ?loops ?nesting ?depth ?lower ?upper ?basis WHERE {
  ?f a code:AnalysedFunction ; rdfs:label ?name ; code:loopCount ?loops ; code:maxLoopNesting ?nesting ;
     code:inFile/rdfs:label ?file ; ex:startLine ?line ; ex:endLine ?end .
  ?e code:estimates ?f ; code:lowerClass ?lower ; code:basis ?basis .
  OPTIONAL { ?f code:transitiveLoopDepth ?depth }
  OPTIONAL { ?e code:upperClass ?upper }
}`);
  const F = new Map();
  for (const r of fnRows) {
    F.set(r.f.value, {
      iri: r.f.value, name: display(r.f.value, r.name.value), label: r.name.value, file: r.file.value, line: num(r.line), end: num(r.end),
      loops: num(r.loops), nesting: num(r.nesting), depth: num(r.depth), lower: local(val(r.lower)), upper: local(val(r.upper)), basis: val(r.basis),
      callees: new Set(), loopList: [], blockers: [], findings: [],
    });
  }
  for (const r of table("complexity", `SELECT ?f ?c WHERE { ?f code:calls ?c . ?c a code:AnalysedFunction }`)) {
    const f = F.get(r.f.value);
    if (f && r.c.value !== r.f.value) f.callees.add(r.c.value);
  }
  const loopRows = table("complexity", `SELECT ?f ?line ?depth ?bound ?expr WHERE {
  ?x a code:Loop ; code:inFunction ?f ; code:startLine ?line ; code:loopDepth ?depth ; code:boundClass ?bound .
  OPTIONAL { ?x code:boundExpression ?expr }
}`);
  for (const r of loopRows) F.get(r.f.value)?.loopList.push({ line: num(r.line), depth: num(r.depth), bound: local(r.bound.value), expr: val(r.expr) });
  for (const f of F.values()) f.loopList.sort((a, b) => a.line - b.line || a.depth - b.depth);
  const blockerRows = table("complexity", `SELECT ?f ?b ?line ?reason ?text ?callee WHERE {
  ?e code:estimates ?f ; code:hasBlocker ?b . ?b code:reason ?reason ; code:startLine ?line .
  OPTIONAL { ?b code:blockerText ?text } OPTIONAL { ?b code:blockedCallee ?callee }
}`);
  for (const r of blockerRows) F.get(r.f.value)?.blockers.push({ line: num(r.line), reason: local(r.reason.value), text: val(r.text), callee: val(r.callee) });
  for (const f of F.values()) f.blockers.sort((a, b) => a.line - b.line || a.reason.localeCompare(b.reason));
  const findingRows = table("complexity", `SELECT ?f ?kind ?line ?evidence WHERE {
  ?x a code:Finding ; code:findingKind ?kind ; code:inFunction ?f ; code:startLine ?line ; code:evidenceText ?evidence
}`);
  for (const r of findingRows) F.get(r.f.value)?.findings.push({ kind: local(r.kind.value), line: num(r.line), evidence: r.evidence.value });
  const candRows = table("complexity", `SELECT ?s ?symbol ?cand ?caller WHERE {
  ?s code:candidates ?cand ; rdfs:label ?symbol . OPTIONAL { ?caller code:calls ?s }
}`);
  const totals = Object.fromEntries(table("complexity", `SELECT (COUNT(DISTINCT ?f) AS ?functions) (COUNT(DISTINCT ?l) AS ?loops) WHERE { ?f a code:AnalysedFunction . OPTIONAL { ?l code:inFunction ?f ; a code:Loop } }`).flatMap((r) => Object.entries(r).map(([k, v]) => [k, num(v)])));

  const brief = (f) => ({ iri: f.iri, name: f.name, label: f.label, file: f.file, line: f.line, end: f.end, src: src(f.file, f.line) });

  // ---- 1. loops through calls: real chains. The graph states each function's depth (code:transitiveLoopDepth) and
  // its own nesting; the loops around each call are what those depths imply: depth(caller) − depth(callee).
  function chainFrom(f) {
    const out = [f];
    let cur = f;
    const seen = new Set([f.iri]);
    while (cur.depth > cur.nesting) {
      const carriers = [...cur.callees].map((c) => F.get(c)).filter((c) => c && c.depth != null && !seen.has(c.iri) && c.depth <= cur.depth && cur.depth - c.depth <= cur.nesting);
      if (!carriers.length) break;
      carriers.sort((a, b) => b.depth - a.depth || a.name.localeCompare(b.name));
      const next = carriers[0];
      out.push(next);
      seen.add(next.iri);
      cur = next;
    }
    return out;
  }
  const chainOf = (fs) => fs.map((f, i) => ({
    ...brief(f), loops: f.loops, nesting: f.nesting, depth: f.depth, lower: f.lower, upper: f.upper, blockers: f.blockers.length,
    loopList: f.loopList.map((l) => ({ line: l.line, depth: l.depth, bound: l.bound, expr: l.expr })),
    around: i < fs.length - 1 ? f.depth - fs[i + 1].depth : null,
    deepestCallee: Math.max(0, ...[...f.callees].map((c) => F.get(c)?.depth ?? 0)),
  }));
  const starts = [...F.values()].filter((f) => f.depth != null && f.depth >= 2 && f.depth > f.nesting).map(chainFrom).filter((c) => c.length >= 2);
  starts.sort((a, b) => b.length - a.length || b[0].depth - a[0].depth || a[0].name.length - b[0].name.length);
  const chains = [];
  const tails = new Set();
  for (const c of starts) {
    const key = c.slice(1).map((f) => f.iri).join(">");
    if (tails.has(key)) continue;
    tails.add(key);
    chains.push(chainOf(c));
    if (chains.length >= 6) break;
  }
  // the README's example, from the shop build: the one chain here whose estimate states an upper class
  const shopRows = table("shop", `SELECT ?f ?name ?loops ?nesting ?depth ?lower ?upper ?line ?end WHERE {
  ?f a code:AnalysedFunction ; rdfs:label ?name ; code:loopCount ?loops ; code:maxLoopNesting ?nesting ; ex:startLine ?line ; ex:endLine ?end .
  ?e code:estimates ?f ; code:lowerClass ?lower . OPTIONAL { ?f code:transitiveLoopDepth ?depth } OPTIONAL { ?e code:upperClass ?upper }
}`);
  const shopLoops = table("shop", `SELECT ?f ?line ?depth ?bound ?expr WHERE { ?x a code:Loop ; code:inFunction ?f ; code:startLine ?line ; code:loopDepth ?depth ; code:boundClass ?bound . OPTIONAL { ?x code:boundExpression ?expr } }`);
  const shopCalls = table("shop", `SELECT ?f ?c WHERE { ?f code:calls ?c . ?c a code:AnalysedFunction }`);
  const SF = new Map(shopRows.map((r) => [r.f.value, { iri: r.f.value, name: r.name.value, label: r.name.value, file: "orders.py", line: num(r.line), end: num(r.end), loops: num(r.loops), nesting: num(r.nesting), depth: num(r.depth), lower: local(r.lower.value), upper: local(val(r.upper)), callees: new Set(), loopList: [], blockers: [] }]));
  for (const r of shopLoops) SF.get(r.f.value)?.loopList.push({ line: num(r.line), depth: num(r.depth), bound: local(r.bound.value), expr: val(r.expr) });
  for (const r of shopCalls) SF.get(r.f.value)?.callees.add(r.c.value);
  const byName = (n) => [...SF.values()].find((f) => f.name === n);
  const shopChain = ["restock", "common", "contains"].map(byName).filter(Boolean);
  const shop = shopChain.map((f, i) => ({
    iri: f.iri, name: f.name, label: f.name, file: f.file, line: f.line, end: f.end, src: null, loops: f.loops, nesting: f.nesting, depth: f.depth, lower: f.lower, upper: f.upper, blockers: 0,
    loopList: f.loopList, around: i < shopChain.length - 1 ? f.depth - shopChain[i + 1].depth : null,
    deepestCallee: Math.max(0, ...[...f.callees].map((c) => SF.get(c)?.depth ?? 0)),
  }));
  const depthDist = {};
  for (const f of F.values()) if (f.depth != null) depthDist[f.depth] = (depthDist[f.depth] || 0) + 1;

  // ---- 2. why no bound: for each reason, functions whose estimate it blocks, small enough to read whole
  const REASONS = ["UncostedCall", "IndirectCall", "AmbiguousCall", "CyclicCall", "BlockedCallee", "DataDependentLoop", "UnboundedLoop", "UnstructuredFlow", "Unparsed"];
  const reasonCount = Object.fromEntries(REASONS.map((r) => [r, 0]));
  for (const f of F.values()) for (const b of f.blockers) reasonCount[b.reason]++;
  const whyOf = (f) => ({
    ...brief(f), lower: f.lower, basis: f.basis, loops: f.loopList.length,
    blockers: f.blockers.map((b) => {
      const c = b.callee && F.get(b.callee);
      const own = c ? Object.entries(c.blockers.reduce((m, x) => ((m[x.reason] = (m[x.reason] || 0) + 1), m), {})).sort((a, z) => z[1] - a[1]) : null;
      return { line: b.line, reason: b.reason, text: b.text, callee: c ? { iri: c.iri, name: c.name, file: c.file, line: c.line, reasons: own, first: c.blockers[0] || null } : null };
    }),
  });
  const why = [];
  for (const r of REASONS) {
    if (!reasonCount[r]) continue;
    const cands = [...F.values()].filter((f) => f.upper == null && f.blockers.some((b) => b.reason === r) && f.blockers.length >= 2 && f.blockers.length <= 7 && f.end - f.line <= 120);
    const score = (f) => new Set(f.blockers.map((b) => b.reason)).size * 10 - Math.abs(f.blockers.length - 4) * 2 - f.name.length / 8 - (/^[a-z_]+_[a-z_]+_[a-z_]+_/.test(f.label) ? 6 : 0);
    cands.sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
    const pick = [];
    for (const f of cands) { if (pick.length >= 3) break; if (!why.some((w) => w.name === f.name) && !pick.some((p) => p.name === f.name)) pick.push(f); }
    if (!pick.length) {
      const any = [...F.values()].filter((f) => f.blockers.some((b) => b.reason === r)).sort((a, b) => a.blockers.length - b.blockers.length)[0];
      if (any) pick.push(any);
    }
    for (const f of pick) if (!why.some((w) => w.iri === f.iri || w.name === f.name)) why.push({ ...whyOf(f), for: r });
  }
  // and the first function of each chain in place 1, so its "why" link lands on it
  for (const c of chains) {
    const f = F.get(c[0].iri);
    if (f && f.upper == null && f.blockers.length <= 12 && !why.some((w) => w.iri === f.iri)) why.push({ ...whyOf(f), for: null });
  }
  const noBound = [...F.values()].filter((f) => f.upper == null).length;

  // ---- 3. resolving a call: external symbols that list candidates, with a caller of each
  const sym = new Map();
  for (const r of candRows) {
    if (!sym.has(r.s.value)) sym.set(r.s.value, { iri: r.s.value, name: r.symbol.value, cands: new Set(), callers: new Set() });
    const s = sym.get(r.s.value);
    s.cands.add(r.cand.value);
    if (r.caller) s.callers.add(r.caller.value);
  }
  const resolve = [];
  const usedCallers = new Set();
  const syms = [...sym.values()].filter((s) => s.callers.size).sort((a, b) => b.cands.size - a.cands.size || b.callers.size - a.callers.size || a.name.localeCompare(b.name));
  const bare = (n) => n.replace(/^\*\./, "").replace(/^.*::/, "");
  for (const s of syms) {
    // the caller: one whose estimate names this call as ambiguous, with resolved calls of its own to contrast
    const callers = [...s.callers].map((c) => F.get(c)).filter(Boolean).filter((c) => !usedCallers.has(c.iri));
    callers.sort((a, b) => (b.callees.size >= 2) - (a.callees.size >= 2) || a.name.length - b.name.length);
    const c = callers[0];
    if (!c) continue;
    const amb = c.blockers.find((b) => b.reason === "AmbiguousCall" && b.text && b.text.startsWith(bare(s.name) + " ("));
    const cands = [...s.cands].map((x) => F.get(x)).filter(Boolean);
    if (!cands.length || !amb) continue;
    const resolved = [...c.callees].map((x) => F.get(x)).filter(Boolean).slice(0, 4);
    resolve.push({
      symbol: { iri: s.iri, name: s.name, callers: s.callers.size },
      caller: { ...brief(c), blockers: c.blockers.length },
      candidates: cands.map((x) => ({ ...brief(x) })),
      ambiguous: amb ? { line: amb.line, text: amb.text } : null,
      resolved: resolved.map((x) => ({ ...brief(x) })),
      resolvedCount: c.callees.size,
    });
    usedCallers.add(c.iri);
    if (resolve.length >= 7) break;
  }
  // one candidate is still not a link: the widest-called symbol with a single candidate
  const single = [...sym.values()].filter((s) => s.cands.size === 1 && s.callers.size).sort((a, b) => b.callers.size - a.callers.size)[0];
  if (single) {
    const c = [...single.callers].map((x) => F.get(x)).filter(Boolean).sort((a, b) => b.callees.size - a.callees.size)[0];
    const x = F.get([...single.cands][0]);
    if (c && x) {
      const amb = c.blockers.find((b) => b.reason === "AmbiguousCall" && b.text && b.text.startsWith(bare(single.name) + " ("));
      resolve.push({ symbol: { iri: single.iri, name: single.name, callers: single.callers.size }, caller: { ...brief(c), blockers: c.blockers.length }, candidates: [brief(x)], ambiguous: amb ? { line: amb.line, text: amb.text } : null, resolved: [...c.callees].map((y) => F.get(y)).filter(Boolean).slice(0, 4).map(brief), resolvedCount: c.callees.size });
    }
  }
  const symbolsWithCandidates = sym.size;
  const candidateLinks = candRows.reduce((s, r) => s.add(r.s.value + " " + r.cand.value), new Set()).size;

  // ---- 4. loop bounds: every class, with real loops of it
  const BOUNDS = ["ConstantBound", "SizeBound", "SentinelBound", "HalvingBound", "Unbounded", "UnknownBound"];
  const loopsBy = Object.fromEntries(BOUNDS.map((b) => [b, []]));
  for (const f of F.values()) for (const l of f.loopList) loopsBy[l.bound]?.push({ fn: f.name, iri: f.iri, file: f.file, line: l.line, depth: l.depth, expr: l.expr, src: src(f.file, l.line) });
  const pickLoops = (b) => {
    const fit = (l) => (l.expr ? (l.expr.length >= 6 && l.expr.length <= 48 ? 0 : 1) : 0);
    const ls = loopsBy[b].slice().sort((x, y) => fit(x) - fit(y) || (x.expr || "").length - (y.expr || "").length || x.fn.localeCompare(y.fn));
    const seen = new Set();
    const out = [];
    for (const l of ls) {
      const k = l.expr || l.fn;
      if (seen.has(k) || (l.expr && l.expr.length > 70)) continue;
      seen.add(k);
      out.push(l);
      if (out.length >= 5) break;
    }
    return out.length ? out : ls.slice(0, 5);
  };
  const bounds = BOUNDS.map((b) => ({ id: b, label: term(b).label, count: loopsBy[b].length, self: (self.loops.find(([k]) => k === b) || [0, 0])[1], examples: pickLoops(b) }));

  // ---- 5. findings: every kind, with the complexity build's own instances
  const KINDS = ["SameCollectionNestedLoops", "LinearCallInLoopCondition", "SortInLoop", "ListMembershipInLoop", "UnmemoizedMultiRecursion", "ConcatInLoop"];
  const findings = KINDS.map((k) => {
    const inst = [];
    for (const f of F.values()) for (const x of f.findings) if (x.kind === k) {
      // for nested loops: the inner loop at the finding's line and the loop around it (the last loop before it one level out)
      let loops = null;
      if (k === "SameCollectionNestedLoops") {
        const i = f.loopList.findIndex((l) => l.line === x.line);
        const inner = f.loopList[i];
        const outer = inner ? f.loopList.slice(0, i).reverse().find((l) => l.depth === inner.depth - 1) : null;
        loops = inner && outer ? { outer, inner } : null;
      }
      inst.push({ fn: f.name, iri: f.iri, file: f.file, line: x.line, evidence: x.evidence, src: src(f.file, x.line), loops });
    }
    inst.sort((a, b) => a.fn.localeCompare(b.fn) || a.line - b.line);
    return { id: k, label: term(k).label, count: inst.length, self: (self.findings.find(([q]) => q === k) || [0, 0])[1], instances: inst };
  });

  return {
    totals: { ...totals, withDepth: [...F.values()].filter((f) => f.depth != null).length, noBound, upper: F.size - noBound },
    reasons: REASONS.map((r) => ({ id: r, label: term(r).label, comment: term(r).comment, count: reasonCount[r], self: (self.blockers.find(([k]) => k === r) || [0, 0])[1] })),
    chain: { chains, shop, depthDist, comment: term("transitiveLoopDepth").comment },
    why,
    resolve: { examples: resolve, symbols: symbolsWithCandidates, links: candidateLinks, comment: term("candidates").comment, callsComment: term("calls").comment, ambiguous: term("AmbiguousCall").comment },
    bounds,
    findings,
    src: { loops: src("loops.rs"), estimate: src("estimate.rs"), findings: src("findings.rs") },
  };
}
