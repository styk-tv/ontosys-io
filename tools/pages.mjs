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
import { SITE, esc } from "./site.mjs";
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
writeFileSync(join(root, "public/robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE.url}/sitemap.xml\n`);
const llms = written.filter((p) => p.llms).map((p) => `- [${p.llms.title}](${SITE.url}/${p.path.replace(/index\.html$/, "")}): ${p.llms.about}`);
writeFileSync(join(root, "public/llms.txt"), `# ontosys

> ontosys turns a git repository's code into an RDF graph: every function, what it calls and what calls it, how complex it is, and how its work grows, read with each language's own grammar (Go, Rust, Python, TypeScript, JavaScript, C). It answers SPARQL over that graph at the command line, in Rust, and in JavaScript as WebAssembly. This site is ontosys ${ctx.pin.version}'s own account of itself; every number on it is ontosys's answer at that version.

- Source: ${SITE.repo} (tag ${ctx.pin.tag})
- npm: ${SITE.npm} · crates.io: ${SITE.crate}
- Vocabulary (Turtle): ${SITE.url}/ns/code.ttl, ${SITE.url}/ns/c.ttl, ${SITE.url}/ns/narratives.ttl, ${SITE.url}/ns/structure.ttl
- Cost catalog (Turtle): ${SITE.url}/ns/cost-catalog.ttl

## Pages

${llms.join("\n")}
`);
console.log(`pages: ${written.length} written`);
