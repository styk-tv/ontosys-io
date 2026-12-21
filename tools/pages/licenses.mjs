// The licences: ontosys's, the fonts', and what this site serves and from where (nothing from another site).
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { meta, page, crumbs, PIN, SITE, CSP, FORM_CSP, FORMS, formsOn, esc, fmt, at, mb, CONTENT, NAME_NOTE } from "../site.mjs";
import { css, words } from "./_ref.mjs";

export default function licenses(ctx) {
  const { root, pin, builds } = ctx;
  const font = (f) => readFileSync(join(root, "public/fonts", f), "utf8").trim();
  const pkg = (p) => JSON.parse(readFileSync(join(root, "node_modules", p, "package.json"), "utf8"));
  const size = (p) => statSync(join(root, p)).size;
  const dirSize = (d) => readdirSync(join(root, d)).reduce((a, f) => a + statSync(join(root, d, f)).size, 0);
  const fonts = readdirSync(join(root, "public/fonts")).filter((f) => f.endsWith(".woff2"));
  const ontosys = pkg("ontosys");
  const dev = ["marked", "n3", "vite"].map(pkg);
  const served = [
    ["The pages", "Written from ontosys's own record at the tag (its ontology files, cost catalog, command-line help, guides, changelog and a build of its own code) by this site's build, then bundled by Vite.", `<a href="${SITE.source}" rel="noopener">this site's source</a>`],
    ["ontosys's WebAssembly", `The npm package <code>ontosys@${esc(ontosys.version)}</code>, ${ontosys.license}: its <code>ontosys_bg.wasm</code> (${mb(pin.wasm.bytes)}, sha256 <code>${esc(pin.wasm.sha256.slice(0, 16))}…</code>) is served as the same bytes npm publishes, and runs in a Web Worker in your browser.`, `<a href="${SITE.npm}" rel="noopener">npm</a>`],
    ["The builds the pages ask", `${builds.map((b) => `<code>${esc(b.id)}</code> (${fmt(b.triples)} triples)`).join(", ")}: each built by the ontosys ${esc(PIN.version)} command line, served gzipped from <code>/data/builds/</code>.`, `<a href="/query/">the query page</a>`],
    ["ontosys's own code, as data", `What ontosys's build of its own code at ${esc(PIN.tag)} holds, as JSON (${mb(dirSize("public/data/self"))}), from <code>git archive ${esc(PIN.tag)}</code>: tracked files only.`, `<a href="/graph/">the graph page</a>`],
    ["The vocabulary", `<code>code.ttl</code>, <code>narratives.ttl</code>, <code>c.ttl</code>, <code>structure.ttl</code>, <code>cost-catalog.ttl</code> and <code>narratives.jsonld</code>, byte for byte from <code>lib/rust/ontology/</code> at ${esc(PIN.tag)}.`, `<a href="/ns/">/ns/</a>`],
    ["The explorer's screenshots", `The ${words(readdirSync(join(root, "public/explorer")).filter((f) => f.endsWith(".png")).length)} pictures the repository keeps in <code>web/screenshots/</code> at ${esc(PIN.tag)}.`, `<a href="/explorer/">/explorer/</a>`],
    ["The fonts", `${fonts.length} files of Inter and Space Grotesk (${mb(fonts.reduce((a, f) => a + size(`public/fonts/${f}`), 0))}), Latin only, under the SIL Open Font License 1.1.`, `<a href="#fonts">below</a>`],
  ];
  const body = `${crumbs([["/", "ontosys"], ["/licenses/", "Licences"]])}
<header class="page-head">
  <p class="kicker">What this site serves, and on what terms</p>
  <h1>Licences</h1>
  <p class="lede">What this site says, draws and counts is yours to use under <a href="${CONTENT.url}" rel="license noopener">${CONTENT.name}</a>, with credit to ${esc(SITE.author)} and links to the site and the project. The code is MIT, and the two typefaces are under the SIL Open Font License. Everything on this site is served from this site: no script, font, picture or request goes to another one.</p>
</header>
<div class="lic">
<section class="sec" id="use" aria-labelledby="use-h">
  <h2 id="use-h">Use and attribution</h2>
  <p>You may copy, share and adapt what you find here, for any purpose, commercial too, as long as you give credit: name the author, link this site (or the page you used) and the project, link the licence, and say whether you changed anything.</p>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>What</th><th>Licence</th><th>Credit</th></tr></thead><tbody>
  <tr><td><b>The text of every page</b>, the figures and their drawings, the tables, the numbers and the data this site computed (the answers, <code>/data/</code>, the link preview picture)</td><td><a href="${CONTENT.url}" rel="license noopener">${CONTENT.name}</a></td><td>${esc(SITE.author)}, <a href="${SITE.authorUrl}" rel="noopener">styk.tv</a>; <a href="/">ontosys.io</a>; <a href="${SITE.repo}" rel="noopener">styk-tv/ontosys</a></td></tr>
  <tr><td><b>Code</b>: this site's source, ontosys, its command line, libraries and WebAssembly, and what this site serves byte for byte from ontosys's repository (the vocabulary and cost catalog in Turtle, the explorer's screenshots)</td><td>MIT</td><td>Keep the copyright notice: © ${esc(SITE.author)}</td></tr>
  <tr><td><b>The fonts</b>, Inter and Space Grotesk</td><td>SIL Open Font License 1.1</td><td><a href="#fonts">below</a></td></tr>
  </tbody></table></div>
  <h3>Credit, ready to copy</h3>
  <p>As text:</p>
  <pre class="credit">From ontosys.io (${SITE.url}), by ${esc(SITE.author)} (${SITE.authorUrl}), licensed ${CONTENT.name} (${CONTENT.url}).
Project: ${SITE.repo}</pre>
  <p>As HTML, with the page you used in place of the first link, and "adapted from" if you changed it:</p>
  <pre class="credit">${esc(`From <a href="${SITE.url}/">ontosys.io</a> by <a href="${SITE.authorUrl}">${SITE.author}</a>, <a href="${CONTENT.url}">${CONTENT.name}</a>. Project: <a href="${SITE.repo}">styk-tv/ontosys</a>.`)}</pre>
  <p>The author: <a href="${SITE.authorUrl}" rel="noopener">${esc(SITE.author)}</a> · <a href="${SITE.linkedin}" rel="noopener">LinkedIn</a> · <a href="${SITE.github}" rel="noopener">GitHub</a> · <a href="${SITE.discord}" rel="noopener">Discord</a>. Machines read the same terms in <a href="/llms.txt">llms.txt</a>, <a href="/robots.txt">robots.txt</a> and <a href="/humans.txt">humans.txt</a>, and every page names its licence in its head.</p>
</section>
<section class="sec" aria-labelledby="ontosys-h">
  <h2 id="ontosys-h">ontosys</h2>
  <p>ontosys, its command line, its library on crates.io and its npm package are released under the MIT licence, © ${esc(SITE.author)}. The text is the repository's <a href="${at("LICENSE")}" rel="noopener">LICENSE</a> at ${esc(PIN.tag)}; the npm package carries its own copy, shown here.</p>
  <details><summary>The licence, as the npm package ships it</summary><pre>${esc(readFileSync(join(root, "node_modules/ontosys/LICENSE"), "utf8").trim())}</pre></details>
  <h3 id="name">The name, and where ontosys lives</h3>
  <p>${esc(NAME_NOTE)}</p>
  <ul class="official">
    <li>The repository: <a href="${SITE.repo}" rel="noopener">github.com/styk-tv/ontosys</a></li>
    <li>The packages: <a href="${SITE.crate}" rel="noopener">crates.io/crates/ontosys</a>, <a href="${SITE.npm}" rel="noopener">npmjs.com/package/ontosys</a>, <a href="${SITE.pypi}" rel="noopener">pypi.org/project/ontosys</a></li>
    <li>The sites: <a href="/">ontosys.io</a> and <a href="${SITE.home2}" rel="noopener">styk.tv/ontosys</a></li>
  </ul>
</section>
<section class="sec" id="fonts" aria-labelledby="fonts-h">
  <h2 id="fonts-h">The fonts</h2>
  <p>Headings are set in Space Grotesk and text in Inter, both under the SIL Open Font License, Version 1.1, and served from this site (${fonts.map((f) => `<code>${esc(f)}</code>`).join(", ")}). Code uses the monospace font your system has.</p>
  <details><summary>Inter: LICENSE-Inter.txt</summary><pre>${esc(font("LICENSE-Inter.txt"))}</pre></details>
  <details><summary>Space Grotesk: LICENSE-SpaceGrotesk.txt</summary><pre>${esc(font("LICENSE-SpaceGrotesk.txt"))}</pre></details>
  <p class="note">The same texts as files: <a href="/fonts/LICENSE-Inter.txt">/fonts/LICENSE-Inter.txt</a>, <a href="/fonts/LICENSE-SpaceGrotesk.txt">/fonts/LICENSE-SpaceGrotesk.txt</a>.</p>
</section>
<section class="sec" aria-labelledby="served-h">
  <h2 id="served-h">What this site serves, and from where</h2>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>What</th><th>Where it comes from</th><th>See</th></tr></thead><tbody>
  ${served.map(([w, from, see]) => `<tr><td><b>${w}</b></td><td>${from}</td><td>${see}</td></tr>`).join("\n  ")}
  </tbody></table></div>
  <p>To build the pages, this site uses ${dev.map((p) => `<code>${esc(p.name)}</code> ${esc(p.version)} (${esc(p.license)})`).join(", ")}. They run when the site is built; what reaches your browser is this site's own code, the ontosys package, and the files listed above.</p>
  <h3>Nothing from another site</h3>
  <p class="csp">Every page carries one Content Security Policy, which lets it load only from this site, run no inline script or style, and compile WebAssembly: <code>${esc(CSP)}</code></p>${formsOn ? `
  <p class="csp">A page with <a href="/contact/">a form</a> may also send what you write to one other address, <code>${esc(FORMS.origin)}</code>, and loads nothing from it: <code>${esc(FORM_CSP)}</code></p>` : ""}
  <p>Links to other sites (GitHub, npm, crates.io) are only links: following one is your choice. There are no analytics and no cookies. The site keeps your choice of light or dark in your browser's storage; <a href="/live/">the live page</a> says what it keeps when it builds.</p>
</section>
</div>`;
  return [{
    path: "licenses/index.html", priority: 0.3,
    html: page({ section: "", head: meta({ title: "Licences and attribution: CC BY 4.0 content, MIT code | ontosys", description: "This site's text, figures and data are CC BY 4.0, credited to Peter Styk with links to ontosys.io and the project; the code is MIT; the fonts are under the SIL OFL 1.1.", path: "/licenses/" }) + css, body }),
  }];
}
