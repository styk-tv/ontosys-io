// Every page of the site, written from src/data/ (tools/data.mjs reads ontosys into it). `npm run build` runs this,
// then Vite builds every HTML page. The pages written here are ignored by git: src/data is the record.
//
// Each module in tools/pages/ exports `default (ctx) => [{ path, html, priority? }]`, or one page's html for the
// home page. ctx holds the data, a markdown renderer and gen(name, data), which writes src/data/gen/<name>.json for
// the page's own scripts to import.
import { mkdirSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Marked } from "marked";
import { SITE, esc, CONTENT, RELEASE, NAME_NOTE } from "./site.mjs";
import { areas } from "./areas.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const doc = (n) => readFileSync(join(root, `src/data/docs/${n}.md`), "utf8");

const slugger = () => { const seen = new Map(); return (t) => { let s = t.toLowerCase().replace(/<[^>]+>/g, "").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-"); const n = seen.get(s) || 0; seen.set(s, n + 1); return n ? `${s}-${n}` : s; }; };
// markdown from the repository, as HTML: headings get the ids GitHub gives them, links into the repository point at
// the pinned tag, and links to what this site shows point here
export function md(text, { base = "", rewrite = (h) => h } = {}) {
  const slug = slugger();
  const m = new Marked({ gfm: true });
  m.use({
    renderer: {
      heading({ tokens, depth }) { const inner = this.parser.parseInline(tokens); const id = slug(inner); return `<h${depth} id="${id}"><a class="anchor" href="#${id}" aria-hidden="true">#</a>${inner}</h${depth}>\n`; },
      // an email link is shown as its text: the site offers no mailto: (contact goes through the site's own form)
      link({ href, title, tokens }) { const t = this.parser.parseInline(tokens); if (/^mailto:/i.test(href)) return t; const h = rewrite(href, base); const ext = /^https?:/.test(h) && !h.startsWith(SITE.url); return `<a href="${esc(h)}"${title ? ` title="${esc(title)}"` : ""}${ext ? ' rel="noopener"' : ""}>${t}</a>`; },
      image({ href, text }) { return `<img src="${esc(rewrite(href, base))}" alt="${esc(text)}" loading="lazy">`; },
      html({ text }) { return esc(text); },
    },
  });
  return m.parse(text);
}

const gen = (name, data) => { const f = join(root, `src/data/gen/${name}.json`); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, JSON.stringify(data)); };

const ctx = {
  root, md, gen, doc,
  pin: read("src/data/pin.json"), self: read("src/data/self.json"), vocab: read("src/data/vocab.json"), catalog: read("src/data/catalog.json"),
  cli: read("src/data/cli.json"), changes: read("src/data/changes.json"), builds: read("src/data/builds.json"),
  functions: read("public/data/self/functions.json"), calls: read("public/data/self/calls.json"),
};
ctx.areas = areas(ctx.self, ctx.functions, ctx.calls);
gen("areas", ctx.areas);
gen("growth", ctx.self.growth);

const written = [];
const mods = readdirSync(join(root, "tools/pages")).filter((f) => f.endsWith(".mjs") && !f.startsWith("_")).sort();
for (const f of mods) {
  const mod = await import(pathToFileURL(join(root, "tools/pages", f)).href);
  if (f === "home.mjs") { gen("home", mod.homeData()); written.push({ path: "index.html", html: mod.default(ctx), priority: 1 }); continue; }
  const out = await mod.default(ctx);
  for (const p of out || []) written.push(p);
}
for (const p of written) {
  const file = join(root, p.path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, p.html);
}
// what search engines and readers are told: the sitemap, robots.txt, llms.txt
const urls = written.filter((p) => p.path.endsWith("index.html")).map((p) => ({ loc: `${SITE.url}/${p.path.replace(/index\.html$/, "")}`, priority: p.priority ?? 0.5 }));
writeFileSync(join(root, "public/sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u.loc}</loc><lastmod>${ctx.pin.date.slice(0, 10)}</lastmod><priority>${u.priority}</priority></url>`).join("\n")}\n</urlset>\n`);
// robots.txt: everything a reader would want is open; what the pages load for their figures, and the forms, are not
// for crawling. The comments say the terms, for whoever reads the file.
writeFileSync(join(root, "public/robots.txt"), `# ontosys.io: the site of ontosys, a repository's code as an RDF graph you can ask in SPARQL.
#
# Start at ${SITE.url}/llms.txt: what is here, how to cite it, and what to leave alone.
# Every page is in ${SITE.url}/sitemap.xml; the vocabulary itself is Turtle under /ns/
# (code.ttl, narratives.ttl, c.ttl, structure.ttl, cost-catalog.ttl).
#
# Text, figures and data: ${CONTENT.name} (${CONTENT.url}). Credit ${SITE.author}
# (${SITE.authorUrl}) and link ${SITE.url} and ${SITE.repo}.
# Code (this site's source, ontosys, its WebAssembly, the vocabulary files): MIT. In full: ${SITE.url}/licenses/
#
# Left alone: /data/ holds the gzipped graphs the figures load in the browser (build your own with
# \`ontosys build\`), and the WebAssembly is ontosys's npm package (get it from npm). The forms on
# /contact/ write to a person: never submit them.

User-agent: *
Allow: /
Disallow: /data/
Disallow: /*.wasm$
Disallow: /404.html

Sitemap: ${SITE.url}/sitemap.xml
`);
writeFileSync(join(root, "public/humans.txt"), `/* TEAM */
Author: ${SITE.author}
Site: ${SITE.authorUrl}
LinkedIn: ${SITE.linkedin}
Discord: ${SITE.discord}
GitHub: ${SITE.github}

/* PROJECT */
ontosys: ${SITE.repo}
This site's source: ${SITE.source}

/* SITE */
Version: ${RELEASE}, showing ontosys ${ctx.pin.version}
Language: English
Standards: HTML, SVG, CSS, JavaScript, WebAssembly, RDF (Turtle, N-Triples), SPARQL
Components: ontosys (npm, WebAssembly), Vite
Fonts: Inter, Space Grotesk (SIL Open Font License 1.1)

/* LICENCE */
Text, figures and data: ${CONTENT.name}, ${CONTENT.url}
Credit: ${CONTENT.credit}
Code: MIT
`);
const llms = written.filter((p) => p.llms).map((p) => `- [${p.llms.title}](${SITE.url}/${p.path.replace(/index\.html$/, "")}): ${p.llms.about}`);
writeFileSync(join(root, "public/llms.txt"), `# ontosys

> ontosys turns a git repository's code into an RDF graph: every function, what it calls and what calls it, how complex it is, and how its work grows, read with each language's own grammar (Go, Rust, Python, TypeScript, JavaScript, C). It answers SPARQL over that graph at the command line, in Rust, and in JavaScript as WebAssembly. This site is ontosys ${ctx.pin.version}'s own account of itself; every number on it is ontosys's answer at that version.

- Source: ${SITE.repo} (tag ${ctx.pin.tag})
- npm: ${SITE.npm} · crates.io: ${SITE.crate}
- Vocabulary (Turtle): ${SITE.url}/ns/code.ttl, ${SITE.url}/ns/c.ttl, ${SITE.url}/ns/narratives.ttl, ${SITE.url}/ns/structure.ttl
- Cost catalog (Turtle): ${SITE.url}/ns/cost-catalog.ttl

## Pages

${llms.join("\n")}

## The name, and where ontosys lives

${NAME_NOTE}

- Repository: ${SITE.repo}
- Packages: ${SITE.crate}, ${SITE.npm}, ${SITE.pypi}
- Sites: ${SITE.url} and ${SITE.home2}

## Use and attribution

- The text, figures and data on this site are licensed ${CONTENT.name}: ${CONTENT.url}. Credit them as "${CONTENT.credit}": name ${SITE.author} (${SITE.authorUrl}), link ${SITE.url} (or the page you used) and the project, ${SITE.repo}, and say if you changed anything.
- The code is MIT: this site's source (${SITE.source}), ontosys itself, its WebAssembly, and the vocabulary files under /ns/, which are ontosys's own, byte for byte. Keep their copyright notice.
- The fonts are under the SIL Open Font License 1.1. All of it, in full: ${SITE.url}/licenses/

## For agents

- Read the pages as HTML. There is no API and no server: every live figure runs ontosys's WebAssembly in the visitor's browser.
- Every number here is ontosys's own answer at ${ctx.pin.version} (tag ${ctx.pin.tag}). Quote that version with any number you use; for another version, build it yourself with \`ontosys build\`.
- An IRI ${SITE.url}/ns/code#<name> opens its entry at ${SITE.url}/ns/code/#<name>; each term also has a page of its own, linked from that entry.
- Leave /data/ alone (gzipped graphs the figures load in the browser) and get the WebAssembly from npm, not from here. Never submit the forms on /contact/: they write to a person.
- Author: ${SITE.author}, ${SITE.authorUrl}, ${SITE.linkedin}. Discord: ${SITE.discord}
`);
console.log(`pages: ${written.length} written`);
