// /404.html: what GitHub Pages serves for an address the site does not have. It names the places that do exist, and
// says where a vocabulary term lives, since a term's IRI is the address most often typed by hand.
import { NAV, meta, page } from "../site.mjs";

const ABOUT = {
  graph: "ontosys's own code, drawn from its graph",
  ns: "the vocabulary: every class and property, at its own address",
  query: "SPARQL over a build, answered in your browser",
  lab: "how ontosys reaches each answer, one step at a time",
  costs: "the catalog of what library calls cost, per language",
  cli: "every command and its options",
  explorer: "the explorer <code>ontosys serve</code> opens in a browser, with a view of what changed",
  live: "a repository, built in your tab",
  changes: "every release, as its changelog records it",
};

export default function notfound() {
  const body = `
<header class="page-head">
  <p class="kicker">404 · not on this site</p>
  <h1>No page at this address</h1>
  <p class="lede">The address may be from an earlier version of the site, or mistyped. A vocabulary term is at its own address under <a href="/ns/">/ns/</a>: <code>https://ontosys.io/ns/code#AnalysedFunction</code> is described at <a href="/ns/code/#AnalysedFunction">/ns/code/#AnalysedFunction</a>.</p>
</header>
<section class="section">
  <h2>What is here</h2>
  <ul class="nf-list">
    <li><a href="/">The home page</a>: what ontosys is, read on a small example and on its own code</li>
${NAV.map(([key, href, label]) => `    <li><a href="${href}">${label}</a>${ABOUT[key] ? `: ${ABOUT[key]}` : ""}</li>`).join("\n")}
  </ul>
</section>`;
  return [{
    path: "404.html",
    html: page({ section: "", head: meta({ title: "Not found · ontosys", description: "No page at this address on ontosys.io.", path: "/404.html" }) + '\n<meta name="robots" content="noindex">', body }),
  }];
}
