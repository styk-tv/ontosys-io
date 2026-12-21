// The cost catalog: what an operation outside the repository costs, as ontosys's catalog at the pin states it
// (src/data/catalog.json, read from lib/rust/ontology/cost-catalog.ttl). /costs/ holds the catalog's own header, a
// summary by language and worst class, and a table per language; /ns/code/cost-catalog/ is the catalog's own IRI.
import { meta, page, crumbs, PIN, SITE, esc, fmt, at, mb, GROWTH } from "../site.mjs";
import { NS, termPath, legend, barRow, plural, words, css, ld } from "./_ref.mjs";

const LANG = { c: "C", python: "Python", rust: "Rust", javascript: "JavaScript" };
const ORDER = Object.fromEntries(GROWTH.map(([g], i) => [g, i]));
const GL = Object.fromEntries(GROWTH);
const FIELDS = [
  ["operation", "Operation"], ["receiverType", "Receiver"], ["worstClass", "Worst"], ["averageClass", "Average"], ["amortizedClass", "Amortised"],
  ["sizeOf", "Grows with"], ["iterates", "Iterates"], ["callbackArg", "Callback"], ["growsArg", "Grows argument"], ["source", "Source"],
];

export default function costs({ catalog, vocab }) {
  const E = catalog.entries;
  const byIri = new Map(vocab.terms.map((t) => [t.iri, t]));
  const term = (l) => byIri.get(NS.code + l);
  const tlink = (l, text = `code:${l}`) => { const t = term(l); return t ? `<a href="${termPath(t)}"><code>${esc(text)}</code></a>` : `<code>${esc(text)}</code>`; };
  const langs = [...new Set(E.map((e) => e.language))];
  const pill = (g) => (g ? `<span class="gc ${esc(g)}">${esc(GL[g] || g)}</span>` : "");
  const val = (v) => (Array.isArray(v) ? v.join(" + ") : v);
  const usedClasses = GROWTH.filter(([g]) => E.some((e) => e.worstClass === g));
  const max = Math.max(...langs.map((l) => E.filter((e) => e.language === l).length));
  const count = (l, g) => E.filter((e) => e.language === l && e.worstClass === g).length;

  const figure = `<div class="sb-fig fig-grow">
    ${langs.map((l) => { const n = E.filter((e) => e.language === l).length; return barRow({ href: `#${l}`, label: `<b>${esc(LANG[l] || l)}</b>`, title: `${LANG[l]}: ${n} entries; worst case ${usedClasses.map(([g, label]) => `${label} ${count(l, g)}`).join(", ")}`, parts: usedClasses.map(([g, label]) => ({ n: count(l, g), cls: `gf-${g}`, title: `${count(l, g)} at worst ${label}` })), total: n, max }); }).join("\n    ")}
  </div>
  ${legend(usedClasses.map(([g, label]) => [`gf-${g}`, label]))}`;
  const matrix = `<div class="tbl-wrap"><table class="tbl matrix"><thead><tr><th>Language</th>${GROWTH.map(([, label]) => `<th>${label}</th>`).join("")}<th class="r">All</th></tr></thead><tbody>
  ${langs.map((l) => `<tr><td><a href="#${l}">${esc(LANG[l])}</a></td>${GROWTH.map(([g]) => { const n = count(l, g); return `<td class="num${n ? "" : " zero"}">${n || "·"}</td>`; }).join("")}<td class="r"><b>${E.filter((e) => e.language === l).length}</b></td></tr>`).join("\n  ")}
  <tr><td><b>All</b></td>${GROWTH.map(([g]) => { const n = E.filter((e) => e.worstClass === g).length; return `<td class="num${n ? "" : " zero"}"><b>${n || "·"}</b></td>`; }).join("")}<td class="r"><b>${E.length}</b></td></tr>
  </tbody></table></div>`;

  const header = esc(catalog.header).replace(/code:(\w+)/g, (m, l) => (term(l) ? `<a href="${termPath(term(l))}"><code>${m}</code></a>` : m));
  const fields = `<dl class="facts">
  ${FIELDS.map(([f, h]) => { const t = term(f); return `<dt>${esc(h)}</dt><dd>${tlink(f)}${t?.comment ? `: ${esc(t.comment)}` : ""}</dd>`; }).join("\n  ")}
</dl>`;

  const table = (l) => {
    const rows = E.filter((e) => e.language === l);
    const cols = FIELDS.filter(([f]) => f === "operation" || f === "worstClass" || f === "source" || rows.some((e) => e[f] != null));
    return `<section class="cat-sec" id="${l}" aria-labelledby="${l}-h" data-group>
  <h2 id="${l}-h">${esc(LANG[l])} <small>${plural(rows.length, "entry", "entries")}${l === "javascript" ? ", which also serve TypeScript and TSX" : ""}</small></h2>
  <div class="tbl-wrap cat-wrap"><table class="tbl cat-tbl" data-sort><thead><tr>${cols.map(([, h]) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>
  ${rows.map((e) => `<tr data-find="${esc([e.operation, e.receiverType, e.worstClass, GL[e.worstClass], e.averageClass && GL[e.averageClass], e.amortizedClass && GL[e.amortizedClass], val(e.sizeOf), e.source].filter(Boolean).join(" ").toLowerCase())}">${cols.map(([f]) => {
    const v = e[f];
    if (f === "operation") return `<td class="op"><code>${esc(v)}</code></td>`;
    if (/Class$/.test(f)) return v ? `<td data-v="${ORDER[v]}">${pill(v)}</td>` : `<td data-v=""><span class="dash">·</span></td>`;
    if (f === "source") return `<td class="src">${esc(v)}</td>`;
    return v != null ? `<td><code>${esc(val(v))}</code></td>` : `<td data-v=""><span class="dash">·</span></td>`;
  }).join("")}</tr>`).join("\n  ")}
  </tbody></table></div>
</section>`;
  };

  // the quadratic entries, named, with the average each states
  const q2 = E.filter((e) => e.worstClass === "ON2");
  const avgs = {};
  for (const e of q2) avgs[e.averageClass || "none"] = (avgs[e.averageClass || "none"] || 0) + 1;
  const quad = {
    avg: Object.entries(avgs).map(([g, n]) => (g === "none" ? `${n} state no average` : `${n} average ${GL[g]}`)).join(", "),
    list: langs.filter((l) => q2.some((e) => e.language === l)).map((l) => `${LANG[l]} ${q2.filter((e) => e.language === l).map((e) => `<code>${esc(e.receiverType ? `${e.receiverType}.${e.operation}` : e.operation)}</code>`).join(", ")}`).join("; "),
  };
  const sizes = {};
  for (const e of E) for (const s of [].concat(e.sizeOf ?? "none")) sizes[s] = (sizes[s] || 0) + 1;
  const body = `${crumbs([["/", "ontosys"], ["/costs/", "Costs"]])}
<header class="page-head">
  <p class="kicker">catalog version <code>${esc(catalog.version)}</code> · <a href="/ns/cost-catalog.ttl">cost-catalog.ttl</a> at ${esc(PIN.tag)}</p>
  <h1>The cost catalog</h1>
  <p class="lede">When a function calls something outside the repository, such as <code>append</code>, <code>sorted</code> or <code>strlen</code>, ontosys cannot read its body. It reads its cost from this catalog instead: ${fmt(E.length)} operations in ${words(langs.length)} languages, each with how its work grows at worst and which size it grows with. A call the catalog does not price is an <a href="/ns/code/individual/UncostedCall/"><code>code:UncostedCall</code></a>, and the estimate states no upper bound.</p>
</header>
<div class="stats">
  ${langs.map((l) => `<div class="stat"><b>${E.filter((e) => e.language === l).length}</b><span>${esc(LANG[l])}</span></div>`).join("\n  ")}
  <div class="stat"><b>${E.filter((e) => e.callbackArg || e.iterates).length}</b><span>run a callback</span></div>
  <div class="stat"><b>${E.filter((e) => e.receiverType).length}</b><span>priced per receiver type</span></div>
</div>

<section class="cat-head" aria-labelledby="hdr-h">
  <h2 id="hdr-h" class="sr-h">The catalog's own header</h2>
  <div class="callout"><p><b>The file's own header</b>, as <code>cost-catalog.ttl</code> opens:</p><pre>${header}</pre></div>
</section>

<section class="sec" aria-labelledby="sum-h">
  <h2 id="sum-h">Worst case, by language</h2>
  <p>Each bar is one language's entries, split by the growth class each states as its worst case (<a href="/ns/code/property/worstClass/"><code>code:worstClass</code></a>). Most are linear in one size: an argument, the receiver, or the output written. Every quadratic entry is a worst case its average does not reach (${quad.avg}): ${quad.list}. There are no Go entries at ${esc(PIN.tag)}.</p>
  ${figure}
  ${matrix}
  <p class="note">What each cost grows with (<a href="/ns/code/property/sizeOf/"><code>code:sizeOf</code></a>): ${Object.entries(sizes).sort((a, b) => b[1] - a[1]).map(([s, n]) => `${s === "none" ? "nothing stated" : `<code>${esc(s)}</code>`} ${fmt(n)}`).join(" · ")}. An entry may name two sizes, which add up.</p>
</section>

<section class="sec" aria-labelledby="fields-h">
  <h2 id="fields-h">The columns</h2>
  <p>Each column is a property of <a href="/ns/code/class/CostEntry/"><code>code:CostEntry</code></a> in <code>code.ttl</code>; the words after each are the file's own.</p>
  ${fields}
  <p class="note">A repository may add entries, and caps on a size (<a href="/ns/code/class/SizeCap/"><code>code:SizeCap</code></a>), in its own <code>.ontosys/cost-catalog.ttl</code>. Estimates use the worst case only; an average or amortised class is recorded as an assumption and never used as a bound.</p>
</section>

<div class="filter-bar" role="search">
  <label for="filter">Find an operation</label>
  <input type="search" id="filter" data-filter="#cat-list" placeholder="a name, a type, a class such as O(n²)" autocomplete="off" spellcheck="false" aria-describedby="filter-n">
  <output id="filter-n" class="note" aria-live="polite">${fmt(E.length)} entries</output>
  <nav class="lang-nav" aria-label="Languages">${langs.map((l) => `<a class="chip" href="#${l}">${esc(LANG[l])}</a>`).join("")}</nav>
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
        head: meta({ title: "The cost catalog: what standard-library calls cost, by language | ontosys", description: `The ${E.length} operations ontosys prices when a call leaves the repository, in C, Python, Rust and JavaScript: worst-case growth, the size it grows with, callbacks, and the source of each cost.`, path: "/costs/" }) + css + ld({ "@context": "https://schema.org", "@type": "Dataset", name: "ontosys cost catalog", version: catalog.version, url: `${SITE.url}/costs/`, description: "What external operations cost, worst case first, by language.", distribution: { "@type": "DataDownload", encodingFormat: "text/turtle", contentUrl: `${SITE.url}/ns/cost-catalog.ttl` }, license: "https://opensource.org/licenses/MIT" }),
        scripts: ["/src/ref/ref.js", "/src/ref/filter.js", "/src/ref/sort.js"],
        body,
      }),
    },
    {
      path: "ns/code/cost-catalog/index.html", priority: 0.3,
      html: page({ section: "ns", head: meta({ title: "https://ontosys.io/ns/code/cost-catalog | ontosys", description: "The IRI of ontosys's cost catalog, and where to read it.", path: "/ns/code/cost-catalog/" }) + css, body: iriBody }),
    },
  ];
}
