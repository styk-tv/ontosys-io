// The explorer: /explorer/, the guide ONTOSYS.SERVE.md at the pin, with the screenshots the repository keeps
// (web/screenshots/, served at /explorer/*.png) where the text talks about them.
import { meta, page, crumbs, PIN, SITE, esc, at } from "../site.mjs";
import { css, ld } from "./_ref.mjs";
import { rewriter, shots, pngSize } from "./_docs.mjs";

export default function explorer(ctx) {
  const text = ctx.doc("SERVE").replace(/^# .*\n+/, "");
  const html = shots(ctx.root, ctx.md(text, { rewrite: rewriter("") }));
  // each screenshot, with the section of the guide it sits in, for the strip at the top
  const strip = [];
  let sec = null;
  for (const m of html.matchAll(/<h2 id="([^"]+)">(?:<a[^>]*>#<\/a>)?(.*?)<\/h2>|<img src="(\/explorer\/[\w-]+\.png)" alt="([^"]*)"/g)) {
    if (m[1]) sec = { id: m[1], title: m[2].replace(/<[^>]+>/g, "") };
    else if (sec) strip.push({ src: m[3], alt: m[4], sec });
  }
  const body = `${crumbs([["/", "ontosys"], ["/explorer/", "Explorer"]])}
<header class="page-head">
  <p class="kicker"><code>ontosys serve</code> · ontosys ${esc(PIN.version)}</p>
  <h1>The explorer</h1>
  <p class="lede">One built graph in a browser: start from a function and follow its calls, see what changed between two builds, and ask it in SPARQL when clicking is not enough.</p>
</header>
<div class="callout"><b>It shows one built graph, read-only, and never fetches a repository.</b> <code>ontosys serve</code> reads what a build already wrote in <code>.ontosys/data/</code> and serves it on <code>127.0.0.1</code>, on your machine. Building is the job of <a href="/cli/">the command line</a> (<a href="/cli/serve/"><code>ontosys serve</code> and its flags</a>), and <a href="/live/">the live page</a> builds a repository in your browser instead.</div>
<ul class="shots" aria-label="The screenshots in the guide">
  ${strip.map((s) => { const [w, h] = pngSize(ctx.root, s.src); return `<li><a href="#${s.sec.id}"><img src="${s.src}" alt="" width="${w}" height="${h}" loading="lazy">${esc(s.alt || s.sec.title)}</a></li>`; }).join("\n  ")}
</ul>
<div class="md">
${html}
</div>
<p class="note">The guide is <a href="${at("ONTOSYS.SERVE.md")}" rel="noopener">ONTOSYS.SERVE.md</a> at ${esc(PIN.tag)}, as the repository has it, and the screenshots are the ones it keeps in <a href="${at("web/screenshots")}" rel="noopener">web/screenshots/</a>. They show ontosys's own repository at an earlier release, as the guide says; this site did not take them.</p>`;
  return [{
    path: "explorer/index.html", priority: 0.7,
    llms: { title: "The explorer", about: "ontosys serve: one built graph in a browser, read-only (explore by following links, a delta view between two builds, SPARQL, statistics, a JSON API); it never fetches a repository" },
    html: page({ section: "explorer", head: meta({ title: "The ontosys explorer: one built graph in your browser, read-only", description: "ontosys serve opens a built graph in a browser on your machine: follow calls from any function, compare two builds, ask SPARQL. It is read-only and never fetches a repository.", path: "/explorer/", image: "/og/ontosys.png" }) + css + ld({ "@context": "https://schema.org", "@type": "TechArticle", headline: "The ontosys explorer", url: `${SITE.url}/explorer/`, image: strip.map((s) => SITE.url + s.src) }), body }),
  }];
}
