// The cost catalog: what an operation outside the repository costs, as ontosys's catalog at the pin states it
// (src/data/catalog.json, read from lib/rust/ontology/cost-catalog.ttl). /costs/ opens on four of its entries at work,
// then draws it: every language against every worst class, what a cost grows with, and four entries read field by
// field; under that, the file's own header and a table per language, which the drawings filter. Every number and
// every word about an entry is the catalog's own. /ns/code/cost-catalog/ is the catalog's own IRI.
import { meta, page, crumbs, PIN, SITE, esc, fmt, at, GROWTH } from "../site.mjs";
import { NS, termPath, plural, words, css, ld } from "./_ref.mjs";

const LANG = { c: "C", python: "Python", rust: "Rust", javascript: "JavaScript" };
const ORDER = Object.fromEntries(GROWTH.map(([g], i) => [g, i]));
const GL = Object.fromEntries(GROWTH);
const FIELDS = [
  ["operation", "Operation"], ["receiverType", "Receiver"], ["worstClass", "Worst"], ["averageClass", "Average"], ["amortizedClass", "Amortised"],
  ["sizeOf", "Grows with"], ["iterates", "Iterates"], ["callbackArg", "Callback"], ["growsArg", "Grows argument"], ["source", "Source"],
];
// a word the filter box takes for one fact about an entry, so a drawing can ask for exactly its own rows
const tok = (k, v) => `${k}:${String(v).replace(/\s+/g, "")}`.toLowerCase();
const worstTok = (g) => `worst:${GL[g].replace(/\s+/g, "")}`;

// four calls as a repository might write them, each with the entry that prices it (found below, or the build stops)
const EXAMPLES = [
  { lang: "python", code: "found.append(x)", recv: "list", op: "append" },
  { lang: "rust", code: "seen.contains(&x)", recv: "Vec", op: "contains" },
  { lang: "javascript", code: "text.includes(word)", recv: "String", op: "includes" },
  { lang: "c", code: "qsort(a, n, sizeof *a, cmp)", recv: null, op: "qsort" },
];
// the entries read field by field: between them they state every column
const SPECIMENS = [["python", "list", "append"], ["c", null, "qsort"], ["javascript", "Array", "map"], ["c", null, "strcat"]];

export default function costs({ catalog, vocab }) {
  const E = catalog.entries;
  const byIri = new Map(vocab.terms.map((t) => [t.iri, t]));
  const term = (l) => byIri.get(NS.code + l);
  const tlink = (l, text = `code:${l}`) => { const t = term(l); return t ? `<a href="${termPath(t)}"><code>${esc(text)}</code></a>` : `<code>${esc(text)}</code>`; };
  const langs = [...new Set(E.map((e) => e.language))];
  const pill = (g) => (g ? `<span class="gc ${esc(g)}">${esc(GL[g] || g)}</span>` : "");
  const val = (v) => (Array.isArray(v) ? v.join(" + ") : v);
  const usedClasses = GROWTH.filter(([g]) => E.some((e) => e.worstClass === g));
  const count = (l, g) => E.filter((e) => e.language === l && e.worstClass === g).length;
  const of = (l) => E.filter((e) => e.language === l);
  const entry = (l, recv, op) => {
    const e = E.find((x) => x.language === l && x.operation === op && (x.receiverType ?? null) === recv);
    if (!e) throw new Error(`costs: the catalog has no ${l} entry ${recv ? `${recv}.` : ""}${op}`);
    return e;
  };
  const nameOf = (e) => (e.receiverType ? `${e.receiverType}.${e.operation}` : e.operation);

  // ---- four entries at work: the call as written, and what the catalog says it costs -----------------------------
  const exPane = ({ lang, code, recv, op }, i) => {
    const e = entry(lang, recv, op);
    const rows = [
      ["worst", pill(e.worstClass)],
      e.averageClass && ["average", pill(e.averageClass)],
      e.amortizedClass && ["amortised", pill(e.amortizedClass)],
      e.sizeOf && ["grows with", `<code>${esc(val(e.sizeOf))}</code>`],
      e.callbackArg && ["callback", `<code>${esc(e.callbackArg)}</code>`],
    ].filter(Boolean);
    const other = [e.averageClass && `its average, ${GL[e.averageClass]}`, e.amortizedClass && `its amortised cost, ${GL[e.amortizedClass]}`].filter(Boolean);
    return `<div class="cx-pane" id="cx-${lang}" role="tabpanel" aria-labelledby="cx-t-${lang}"${i ? " hidden" : ""}>
      <div class="cx-flow">
        <div class="cx-repo"><span class="cx-cap">your repository</span><code class="cx-code">${esc(code)}</code></div>
        <svg class="cx-arrow" viewBox="0 0 64 40" aria-hidden="true"><path class="cx-line" d="M2 20H40"/><path class="cx-tri" d="M40 9.5L60 20L40 30.5Z"/><circle class="cx-dot" cx="2" cy="20" r="3.2"/></svg>
        <div class="cx-entry"><span class="cx-cap">the catalog · ${esc(LANG[lang])}</span>
          <b class="cx-name"><code>${esc(nameOf(e))}</code></b>
          <dl class="cx-dl">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
        </div>
      </div>
      <p class="cx-say">The estimate takes the worst case, ${pill(e.worstClass)}${other.length ? `; ${other.join(" and ")}, is recorded as an assumption and never used as a bound` : ""}. <span class="cx-src">Source: ${esc(e.source)}.</span></p>
    </div>`;
  };
  const examples = `<div class="cx" id="cx">
    <div class="cx-tabs" role="tablist" aria-label="A call that leaves the repository, in four languages">
      ${EXAMPLES.map((x, i) => `<button type="button" class="cx-tab" id="cx-t-${x.lang}" role="tab" data-cx="${x.lang}" aria-controls="cx-${x.lang}" aria-selected="${i ? "false" : "true"}"${i ? ' tabindex="-1"' : ""}>${esc(LANG[x.lang])}</button>`).join("")}
    </div>
    ${EXAMPLES.map(exPane).join("\n    ")}
  </div>`;

  // ---- every language against every worst class: a bubble as large as its count, each a way into the tables ----
  const maxCell = Math.max(...langs.flatMap((l) => usedClasses.map(([g]) => count(l, g))));
  const grid = (compact) => {
    const W = compact ? 400 : 860, labW = compact ? 88 : 156, totW = compact ? 34 : 58, top = compact ? 40 : 42, rowH = compact ? 54 : 66, foot = compact ? 26 : 32;
    const colW = (W - labW - totW) / usedClasses.length, H = top + langs.length * rowH + foot;
    const rmax = Math.min(colW, rowH) / 2 - (compact ? 3 : 4), rmin = compact ? 6 : 7.5;
    const cx = (i) => labW + colW * (i + 0.5), cy = (j) => top + rowH * (j + 0.5);
    const head = usedClasses.map(([g, label], i) => `<a href="#find" data-q="${worstTok(g)}" data-fresh><text class="bb-h gf-${g}" x="${cx(i).toFixed(1)}" y="${compact ? (i % 2 ? 30 : 15) : 22}" text-anchor="middle">${label}</text></a>`).join("");
    const guides = usedClasses.map((_, i) => `<line class="bb-guide" x1="${cx(i).toFixed(1)}" y1="${top}" x2="${cx(i).toFixed(1)}" y2="${top + langs.length * rowH}"/>`).join("") + langs.map((_, j) => `<line class="bb-rule" x1="0" y1="${top + rowH * j}" x2="${W}" y2="${top + rowH * j}"/>`).join("") + `<line class="bb-rule" x1="0" y1="${top + rowH * langs.length}" x2="${W}" y2="${top + rowH * langs.length}"/>`;
    const rows = langs.map((l, j) => {
      const n = of(l).length;
      const cells = usedClasses.map(([g, label], i) => {
        const c = count(l, g);
        if (!c) return `<circle class="bb-none" cx="${cx(i).toFixed(1)}" cy="${cy(j).toFixed(1)}" r="2"/>`;
        const r = Math.max(rmin, rmax * Math.sqrt(c / maxCell)), inside = r >= (compact ? 11 : 13);
        return `<a class="bb-cell" href="#${l}" data-q="${tok("in", l)} ${worstTok(g)}" data-fresh><title>${LANG[l]}: ${plural(c, "entry", "entries")} at worst ${label}. Show them.</title><circle class="gf-${g}" cx="${cx(i).toFixed(1)}" cy="${cy(j).toFixed(1)}" r="${r.toFixed(1)}"/><text class="bb-n${inside ? " in" : ""}" x="${(inside ? cx(i) : cx(i) + r + 4).toFixed(1)}" y="${(cy(j) + 4.5).toFixed(1)}"${inside ? ' text-anchor="middle"' : ""}>${c}</text></a>`;
      }).join("");
      return `<a href="#${l}" data-q="${tok("in", l)}" data-fresh><text class="bb-l" x="${compact ? 4 : 12}" y="${(cy(j) + (compact ? 0 : -1)).toFixed(1)}">${LANG[l]}</text><text class="bb-s" x="${compact ? 4 : 12}" y="${(cy(j) + (compact ? 14 : 16)).toFixed(1)}">${compact ? n : plural(n, "entry", "entries")}</text></a>${cells}${compact ? "" : `<text class="bb-t" x="${W - 12}" y="${(cy(j) + 5).toFixed(1)}" text-anchor="end">${n}</text>`}`;
    }).join("");
    const totals = usedClasses.map(([g], i) => `<text class="bb-f" x="${cx(i).toFixed(1)}" y="${H - (compact ? 8 : 10)}" text-anchor="middle">${E.filter((e) => e.worstClass === g).length}</text>`).join("");
    return `<svg class="bb ${compact ? "bb-sm" : "bb-lg"}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Entries by language and worst class: ${langs.map((l) => `${LANG[l]} ${usedClasses.map(([g, label]) => `${label} ${count(l, g)}`).join(", ")}`).join("; ")}">${guides}${head}${rows}<text class="bb-s" x="${compact ? 4 : 12}" y="${H - (compact ? 8 : 10)}">all</text>${totals}${compact ? "" : `<text class="bb-t" x="${W - 12}" y="${H - 10}" text-anchor="end">${E.length}</text>`}</svg>`;
  };
  const beyond = GROWTH.filter(([g]) => !usedClasses.some(([u]) => u === g) && ORDER[g] > Math.max(...usedClasses.map(([u]) => ORDER[u]))).map(([, label]) => label);
  const matrix = `<div class="tbl-wrap"><table class="tbl matrix"><thead><tr><th>Language</th>${GROWTH.map(([, label]) => `<th>${label}</th>`).join("")}<th class="r">All</th></tr></thead><tbody>
  ${langs.map((l) => `<tr><td><a href="#${l}">${esc(LANG[l])}</a></td>${GROWTH.map(([g]) => { const n = count(l, g); return `<td class="num${n ? "" : " zero"}">${n || "·"}</td>`; }).join("")}<td class="r"><b>${of(l).length}</b></td></tr>`).join("\n  ")}
  <tr><td><b>All</b></td>${GROWTH.map(([g]) => { const n = E.filter((e) => e.worstClass === g).length; return `<td class="num${n ? "" : " zero"}"><b>${n || "·"}</b></td>`; }).join("")}<td class="r"><b>${E.length}</b></td></tr>
  </tbody></table></div>`;

  // ---- what a cost grows with: the parts of a call, each with the entries that grow with it -----------------------
  const sizes = {};
  for (const e of E) for (const s of [].concat(e.sizeOf ?? "none")) sizes[s] = (sizes[s] || 0) + 1;
  const sizeMax = Math.max(...Object.entries(sizes).filter(([s]) => s !== "none").map(([, n]) => n));
  const part = (s) => {
    const n = sizes[s] || 0, h = Math.max(3, Math.round((n / sizeMax) * 72));
    return `<a class="an-part" href="#find" data-q="${tok("size", s)}" data-fresh title="${plural(n, "entry", "entries")} grow with ${s}. Show them."><code>${s}</code><svg class="an-bar" viewBox="0 0 26 76" width="26" height="76" aria-hidden="true"><rect x="12" y="0" width="2" height="76" class="an-rail"/><rect x="5" y="0" width="16" height="${h}" rx="5" class="an-fill"/></svg><b>${fmt(n)}</b></a>`;
  };
  const args = Object.keys(sizes).filter((s) => /^arg\d+$/.test(s)).sort();
  const unsized = E.filter((e) => e.sizeOf == null);
  const unsizedO1 = unsized.filter((e) => e.worstClass === "O1").length;
  const anatomy = `<div class="an" role="group" aria-label="The parts of a call, each with the number of entries whose cost grows with it">
    ${part("receiver")}<span class="an-p">.</span><span class="an-op"><code>operation</code></span><span class="an-p">(</span>${args.map(part).join('<span class="an-p">,</span>')}<span class="an-p">)</span><span class="an-p an-to">→</span>${part("output")}
  </div>
  <p class="note">${fmt(unsized.length)} entries state no size${unsizedO1 === unsized.length ? `, and every one of them is ${GL.O1}: its cost does not grow` : `; ${fmt(unsizedO1)} of them are ${GL.O1}`}. An entry may name two sizes, which add up, so the numbers above sum to more than the entries that state one.</p>`;

  // ---- four entries, read field by field ---------------------------------------------------------------------------
  const specimen = ([l, recv, op]) => {
    const e = entry(l, recv, op);
    const rows = FIELDS.filter(([f]) => f !== "operation" && f !== "source" && e[f] != null).map(([f, h]) => `<dt>${tlink(f)}<small>${esc(h.toLowerCase())}</small></dt><dd>${/Class$/.test(f) ? pill(e[f]) : `<code>${esc(val(e[f]))}</code>`}</dd>`).join("");
    return `<article class="sp sp-${l}"><header><span class="tag">${esc(LANG[l])}</span><code class="sp-name">${esc(nameOf(e))}</code></header><dl class="sp-dl">${rows}</dl><p class="sp-src">${tlink("source")} ${esc(e.source)}</p></article>`;
  };
  const header = esc(catalog.header).replace(/code:(\w+)/g, (m, l) => (term(l) ? `<a href="${termPath(term(l))}"><code>${m}</code></a>` : m));
  const fields = `<dl class="facts">
  ${FIELDS.map(([f, h]) => { const t = term(f); return `<dt>${esc(h)}</dt><dd>${tlink(f)}${t?.comment ? `: ${esc(t.comment)}` : ""}</dd>`; }).join("\n  ")}
</dl>`;

  // ---- the tables ---------------------------------------------------------------------------------------------------
  const findOf = (e) => [
    e.operation, e.receiverType, GL[e.worstClass], e.averageClass && GL[e.averageClass], e.amortizedClass && GL[e.amortizedClass], val(e.sizeOf), e.source,
    tok("in", e.language), worstTok(e.worstClass), ...[].concat(e.sizeOf ?? []).map((s) => tok("size", s)),
    (e.callbackArg || e.iterates) && "has:callback", e.receiverType && "has:receiver", e.averageClass && "has:average", e.amortizedClass && "has:amortised",
  ].filter(Boolean).join(" ").toLowerCase();
  const mini = (rows) => {
    let x = 0;
    return `<svg class="cat-mini" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true">${usedClasses.map(([g]) => { const w = (rows.filter((e) => e.worstClass === g).length / rows.length) * 100; const r = w ? `<rect class="gf-${g}" x="${x.toFixed(2)}" y="0" width="${Math.max(0, w - 0.5).toFixed(2)}" height="6"/>` : ""; x += w; return r; }).join("")}</svg>`;
  };
  const table = (l) => {
    const rows = of(l);
    const cols = FIELDS.filter(([f]) => f === "operation" || f === "worstClass" || f === "source" || rows.some((e) => e[f] != null));
    return `<section class="cat-sec" id="${l}" aria-labelledby="${l}-h" data-group>
  <h2 id="${l}-h">${esc(LANG[l])} <small>${plural(rows.length, "entry", "entries")}${l === "javascript" ? ", which also serve TypeScript and TSX" : ""}</small></h2>
  ${mini(rows)}
  <div class="tbl-wrap cat-wrap"><table class="tbl cat-tbl" data-sort><thead><tr>${cols.map(([, h]) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>
  ${rows.map((e) => `<tr data-find="${esc(findOf(e))}">${cols.map(([f]) => {
    const v = e[f];
    if (f === "operation") return `<td class="op"><code>${esc(v)}</code></td>`;
    if (/Class$/.test(f)) return v ? `<td data-v="${ORDER[v]}">${pill(v)}</td>` : `<td data-v=""><span class="dash">·</span></td>`;
    if (f === "source") return `<td class="src">${esc(v)}</td>`;
    return v != null ? `<td><code>${esc(val(v))}</code></td>` : `<td data-v=""><span class="dash">·</span></td>`;
  }).join("")}</tr>`).join("\n  ")}
  </tbody></table></div>
</section>`;
  };
  const chip = (q, html, n) => `<button type="button" class="chip fq" data-q="${q}" aria-pressed="false">${html} <small>${fmt(n)}</small></button>`;
  const quick = `<div class="fq-row" role="group" aria-label="Narrow the tables">
    <span class="fq-l">Worst</span>${usedClasses.map(([g]) => chip(worstTok(g), pill(g), E.filter((e) => e.worstClass === g).length)).join("")}
    <span class="fq-l">With</span>${chip("has:callback", "a callback", E.filter((e) => e.callbackArg || e.iterates).length)}${chip("has:receiver", "a receiver type", E.filter((e) => e.receiverType).length)}${chip("has:average", "an average", E.filter((e) => e.averageClass).length)}${chip("has:amortised", "an amortised cost", E.filter((e) => e.amortizedClass).length)}
  </div>`;

  // the quadratic entries, named, with the average each states
  const q2 = E.filter((e) => e.worstClass === "ON2");
  const avgs = {};
  for (const e of q2) avgs[e.averageClass || "none"] = (avgs[e.averageClass || "none"] || 0) + 1;
  const quad = {
    avg: Object.entries(avgs).map(([g, n]) => (g === "none" ? `${n} state no average` : `${n} average ${GL[g]}`)).join(", "),
    list: langs.filter((l) => q2.some((e) => e.language === l)).map((l) => `${LANG[l]} ${q2.filter((e) => e.language === l).map((e) => `<code>${esc(nameOf(e))}</code>`).join(", ")}`).join("; "),
  };
  const body = `${crumbs([["/", "ontosys"], ["/costs/", "Costs"]])}
<header class="page-head cat-top">
  <div>
    <p class="kicker">catalog version <code>${esc(catalog.version)}</code> · <a href="/ns/cost-catalog.ttl">cost-catalog.ttl</a> at ${esc(PIN.tag)}</p>
    <h1>The cost catalog</h1>
    <p class="lede">When a function calls something outside the repository, such as <code>append</code>, <code>sorted</code> or <code>strlen</code>, ontosys cannot read its body. It reads its cost from this catalog instead: ${fmt(E.length)} operations in ${words(langs.length)} languages, each with how its work grows at worst and which size it grows with.</p>
    <p class="cat-un">A call the catalog does not price is an <a href="/ns/code/individual/UncostedCall/"><code>code:UncostedCall</code></a>, and the estimate states no upper bound.</p>
  </div>
  ${examples}
</header>

<section class="sec" aria-labelledby="sum-h">
  <h2 id="sum-h">Worst case, by language</h2>
  <p>Each bubble is the entries of one language that state one growth class as their worst case (<a href="/ns/code/property/worstClass/"><code>code:worstClass</code></a>), as large as their number. Most are linear in one size: an argument, the receiver, or the output written.${beyond.length ? ` No entry is ${beyond[0]} or worse.` : ""} Choose a bubble, a language or a class for its entries in the tables below.</p>
  <figure class="scene bb-fig">${grid(false)}${grid(true)}</figure>
  <p class="note">Every quadratic entry is a worst case its average does not reach (${quad.avg}): ${quad.list}. There are no Go entries at ${esc(PIN.tag)}.</p>
  <details class="cat-more"><summary>The same numbers, as a table</summary>${matrix}</details>
</section>

<section class="sec" aria-labelledby="grows-h">
  <h2 id="grows-h">What a cost grows with</h2>
  <p>A cost is a growth class <em>of something</em>: <a href="/ns/code/property/sizeOf/"><code>code:sizeOf</code></a> names the part of the call whose size it grows with. Under each part of this call is the number of entries that grow with it.</p>
  ${anatomy}
</section>

<section class="sec" aria-labelledby="fields-h">
  <h2 id="fields-h">An entry, read</h2>
  <p>Four entries as the catalog states them, each field under the property of <a href="/ns/code/class/CostEntry/"><code>code:CostEntry</code></a> that holds it. Between them they use every column of the tables.</p>
  <div class="sp-row">${SPECIMENS.map(specimen).join("")}</div>
  <h3 id="columns-h">The columns</h3>
  <p>The words after each property are <code>code.ttl</code>'s own.</p>
  ${fields}
  <p class="note">A repository may add entries, and caps on a size (<a href="/ns/code/class/SizeCap/"><code>code:SizeCap</code></a>), in its own <code>.ontosys/cost-catalog.ttl</code>. Estimates use the worst case only; an average or amortised class is recorded as an assumption and never used as a bound.</p>
  <div class="cat-head" id="hdr">
    <h3 id="hdr-h">The catalog's own header</h3>
    <div class="callout"><p><b>The file's own header</b>, as <code>cost-catalog.ttl</code> opens:</p><pre>${header}</pre></div>
  </div>
</section>

<section class="sec cat-find" id="find" aria-labelledby="find-h">
  <h2 id="find-h">Every entry</h2>
  <p>${fmt(E.length)} entries, a table for each language. ${fmt(E.filter((e) => e.callbackArg || e.iterates).length)} run a callback, and ${fmt(E.filter((e) => e.receiverType).length)} are priced for one receiver type.</p>
</section>
<div class="filter-bar" role="search">
  <label for="filter">Find an operation</label>
  <input type="search" id="filter" data-filter="#cat-list" placeholder="a name, a type, a class such as O(n²)" autocomplete="off" spellcheck="false" aria-describedby="filter-n">
  <output id="filter-n" class="note" aria-live="polite">${fmt(E.length)} entries</output>
  <nav class="lang-nav" aria-label="Languages">${langs.map((l) => `<a class="chip" href="#${l}">${esc(LANG[l])}</a>`).join("")}</nav>
  ${quick}
</div>
<div id="cat-list" data-noun="entries">
${langs.map(table).join("\n")}
<p class="note" data-empty hidden>No entry matches.</p>
</div>
<p class="note">Click a column's name to sort by it; click again to reverse, and a third time for the catalog's own order. The same entries as Turtle: <a href="/ns/cost-catalog.ttl">/ns/cost-catalog.ttl</a>, or <a href="${at("lib/rust/ontology/cost-catalog.ttl")}" rel="noopener">at ${esc(PIN.tag)} on GitHub</a>.</p>`;

  const iriBody = `${crumbs([["/", "ontosys"], ["/ns/", "Vocabulary"], ["/ns/code/", "code"], ["/ns/code/cost-catalog/", "cost-catalog"]])}
<header class="page-head">
  <p class="kicker">An IRI of the code vocabulary</p>
  <h1 class="term-title">https://ontosys.io/ns/code/cost-catalog</h1>
  <p class="lede">The cost catalog's own name: <code>cost-catalog.ttl</code> gives it <code>owl:versionInfo "${esc(catalog.version)}"</code>, and every build that prices a call records that version (<a href="/ns/code/property/catalogVersion/"><code>code:catalogVersion</code></a>).</p>
</header>
<ul class="cards">
  <li><a class="card" href="/costs/"><span class="tag">Read it</span><h3>The cost catalog</h3><p>${fmt(E.length)} entries in ${words(langs.length)} languages, as tables you can sort and search.</p></a></li>
  <li><a class="card" href="/ns/cost-catalog.ttl"><span class="tag">Turtle</span><h3>cost-catalog.ttl</h3><p>The file as ontosys ships it at ${esc(PIN.tag)}.</p></a></li>
  <li><a class="card" href="/ns/code/class/CostEntry/"><span class="tag">Class</span><h3>code:CostEntry</h3><p>What one entry is, and the shape that judges it.</p></a></li>
</ul>`;
  return [
    {
      path: "costs/index.html", priority: 0.8,
      llms: { title: "The cost catalog", about: `the ${E.length} standard-library operations (C, Python, Rust, JavaScript) ontosys prices when a call leaves the repository: worst, average and amortised growth, the size each grows with, and where each cost comes from` },
      html: page({
        section: "costs",
        head: meta({ title: "The ontosys cost catalog: what library calls cost, by language", description: `The ${E.length} operations ontosys prices when a call leaves the repository, in C, Python, Rust and JavaScript: worst-case growth, the size it grows with, callbacks, and the source of each cost.`, path: "/costs/" }) + css + ld({ "@context": "https://schema.org", "@type": "Dataset", name: "ontosys cost catalog", version: catalog.version, url: `${SITE.url}/costs/`, description: "What external operations cost, worst case first, by language.", distribution: { "@type": "DataDownload", encodingFormat: "text/turtle", contentUrl: `${SITE.url}/ns/cost-catalog.ttl` }, license: "https://opensource.org/licenses/MIT" }),
        scripts: ["/src/ref/ref.js", "/src/ref/filter.js", "/src/ref/sort.js", "/src/costs/costs.js"],
        body,
      }),
    },
    {
      path: "ns/code/cost-catalog/index.html", priority: 0.3,
      html: page({ section: "ns", head: meta({ title: "https://ontosys.io/ns/code/cost-catalog | ontosys", description: "The IRI of ontosys's cost catalog, and where to read it.", path: "/ns/code/cost-catalog/" }) + css, body: iriBody }),
    },
  ];
}
