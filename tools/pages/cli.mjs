// The command line: /cli/ (every command, and the guide ONTOSYS.CLI.md at the pin) and /cli/<command>/ (its --help
// as the binary at the pin prints it, and what the guide says about it). From src/data/cli.json and ctx.doc("CLI").
import { meta, page, crumbs, PIN, SITE, esc, fmt, at, clipText } from "../site.mjs";
import { css, ld, words } from "./_ref.mjs";
import { rewriter, sections } from "./_docs.mjs";

// which of the guide's sections is about which command (the guide is written as tasks, not commands)
const GUIDE = {
  init: ["Build a graph", "Graph any folder"],
  build: ["Build a graph"],
  stats: ["Look at what it holds"],
  query: ["Ask it questions"],
  diff: ["Compare two versions"],
  impact: ["See what a change reaches"],
  claims: ["Check what doc comments promise"],
  export: ["Export it"],
  watch: ["Keep it current"],
  clean: ["Keep it current"],
  serve: ["Browse it"],
  survey: ["Follow repositories over time"],
};
const COMMON = new Set(["-p", "-v", "-h", "-V"]);

export default function cli(ctx) {
  const { cli: C } = ctx;
  const guide = ctx.doc("CLI").replace(/^# .*\n+/, "");
  const parts = sections(guide);
  const ref = parts.find((s) => s.title === "Reference");
  // the reference, cut at each "**`ontosys <command>" paragraph
  const refOf = {};
  if (ref) {
    let cur = null;
    for (const line of ref.text.split("\n").slice(1)) {
      const m = /^\*\*`ontosys (\w+)/.exec(line);
      if (m) cur = refOf[m[1]] = [];
      if (cur) cur.push(line);
    }
  }
  const own = (help) => help.split("\n").filter((l) => /^\s+(-\w,\s+)?--?[\w-]+/.test(l)).map((l) => l.trim().split(/[\s,]+/)[0]).filter((f) => !COMMON.has(f) && !["--path", "--verbose", "--help", "--version"].includes(f));
  const flagsOf = (c) => c.help.split("\n").filter((l) => /^\s+(-\w,\s+)?--[\w-]+/.test(l)).map((l) => (/--[\w-]+/.exec(l) || [])[0]).filter((f) => !["--path", "--verbose", "--help", "--version"].includes(f));
  const cmds = C.commands;
  const out = [];
  const why = {
    serve: `<div class="callout"><b>One built graph, read-only.</b> <code>ontosys serve</code> shows the graph a build already wrote in <code>.ontosys/data/</code>, on <code>127.0.0.1</code>; it changes nothing and never fetches a repository. What it shows is on <a href="/explorer/">the explorer's page</a>. To build a repository in your browser instead, see <a href="/live/">the live page</a>.</div>`,
    query: `<div class="callout">The same question, asked in your browser with ontosys's WebAssembly, over three real builds: <a href="/query/">the query page</a>. Every term a query names has its page in <a href="/ns/">the vocabulary</a>.</div>`,
    build: `<div class="callout">What the files a build writes say is described term by term in <a href="/ns/">the vocabulary</a>; a call that leaves the repository is priced from <a href="/costs/">the cost catalog</a>.</div>`,
  };

  // ---- /cli/ ----
  const cards = cmds.map((c) => { const f = flagsOf(c); return `<li><a class="card" href="/cli/${c.name}/"><span class="tag">ontosys ${esc(c.name)}</span><h3><code>ontosys ${esc(c.name)}</code></h3><p>${esc(c.about)}</p><p class="flags">${f.length ? f.map((x) => esc(x)).join(" ") : "no options of its own"}</p></a></li>`; }).join("\n  ");
  const body = `${crumbs([["/", "ontosys"], ["/cli/", "CLI"]])}
<header class="page-head">
  <p class="kicker">ontosys ${esc(C.version)} · the command line</p>
  <h1>The command line</h1>
  <p class="lede">Build a repository's graph, ask it questions in SPARQL, compare two builds function by function, and see which callers a change reaches. ${words(cmds.length)[0].toUpperCase() + words(cmds.length).slice(1)} commands, each with its <code>--help</code> as the binary at ${esc(PIN.tag)} prints it, and below them the guide from the repository.</p>
</header>
<pre class="help help-top"><code>$ ontosys --help
${esc(C.help.trimEnd())}</code></pre>
<ul class="cards cmd-cards">
  ${cards}
</ul>
<div class="callout"><b>Three ways in, kept apart.</b> The command line builds and asks. <a href="/explorer/">The explorer</a> (<code>ontosys serve</code>) shows one built graph, read-only, and never fetches a repository. <a href="/live/">The live page</a> streams a repository into your browser and builds it there.</div>
<section class="sec" aria-labelledby="guide-h">
  <h2 id="guide-h">The guide</h2>
  <p class="note"><a href="${at("ONTOSYS.CLI.md")}" rel="noopener">ONTOSYS.CLI.md</a> at ${esc(PIN.tag)}, as the repository has it. Its examples were run on public projects; links to the explorer's guide open <a href="/explorer/">its page here</a>.</p>
  <div class="md">${ctx.md(guide, { rewrite: rewriter("") })}</div>
</section>`;
  out.push({
    path: "cli/index.html", priority: 0.8,
    llms: { title: "The command line", about: `ontosys's ${cmds.length} commands (init, build, query, diff, impact, claims, serve, survey and the rest), each with its --help at ${PIN.tag}, and the command-line guide` },
    html: page({ section: "cli", head: meta({ title: "The ontosys command line: build, query, diff, impact | ontosys", description: `ontosys ${C.version} at the command line: ${cmds.map((c) => c.name).join(", ")}. Each command's --help, and the guide with real runs on public projects.`, path: "/cli/" }) + css + ld({ "@context": "https://schema.org", "@type": "SoftwareApplication", name: "ontosys", applicationCategory: "DeveloperApplication", operatingSystem: "Linux, macOS", softwareVersion: C.version, url: `${SITE.url}/cli/`, codeRepository: SITE.repo, license: "https://opensource.org/licenses/MIT" }), body }),
  });

  // ---- /cli/<command>/ ----
  cmds.forEach((c, i) => {
    const path = `/cli/${c.name}/`;
    const secs = (GUIDE[c.name] || []).map((t) => parts.find((p) => p.title === t)).filter(Boolean);
    const prev = cmds[i - 1], next = cmds[i + 1];
    const f = own(c.help);
    const side = `<aside class="cmd-side" aria-label="Every command"><ul>${cmds.map((x) => `<li><a href="/cli/${x.name}/"${x === c ? ' aria-current="page"' : ""}>${esc(x.name)}</a></li>`).join("")}</ul></aside>`;
    const guideHtml = secs.length ? secs.map((s) => `<div class="md from-guide">${ctx.md(s.text, { rewrite: rewriter("/cli/") })}</div>`).join("\n") : "";
    const refHtml = refOf[c.name] ? `<div class="md">${ctx.md(refOf[c.name].join("\n"), { rewrite: rewriter("/cli/") })}</div>` : "";
    const body = `${crumbs([["/", "ontosys"], ["/cli/", "CLI"], [path, `ontosys ${c.name}`]])}
<div class="cmd-grid">
<article>
  <header class="page-head term-head">
    <p class="kicker">a command of ontosys ${esc(C.version)}</p>
    <h1 class="term-title">ontosys ${esc(c.name)}</h1>
    <p class="lede">${esc(c.about)}.</p>
  </header>
  ${why[c.name] || ""}
  <section class="tsec" aria-labelledby="help-h">
    <h2 id="help-h">Its <code>--help</code></h2>
    <pre class="help"><code>$ ontosys ${esc(c.name)} --help
${esc(c.help.trimEnd())}</code></pre>
    <p class="note">Printed by the ontosys ${esc(C.version)} binary. ${f.length ? `${words(f.length)[0].toUpperCase() + words(f.length).slice(1)} option${f.length === 1 ? "" : "s"} of its own; the rest` : "It has no options of its own; the ones listed"} (<code>-p</code>, <code>-v</code>, <code>-h</code>, <code>-V</code>) every command takes.</p>
  </section>
  ${refHtml ? `<section class="tsec" aria-labelledby="ref-h"><h2 id="ref-h">In the guide's reference</h2>${refHtml}<p class="note">From <a href="/cli/#reference">the reference</a> in <a href="${at("ONTOSYS.CLI.md")}" rel="noopener">ONTOSYS.CLI.md</a> at ${esc(PIN.tag)}.</p></section>` : ""}
  ${guideHtml ? `<section class="tsec" aria-labelledby="guide-h"><h2 id="guide-h">From the guide</h2><p class="note">The guide's section${secs.length > 1 ? "s" : ""} on it, as the repository has ${secs.length > 1 ? "them" : "it"}: ${secs.map((s) => `<a href="/cli/#${s.title.toLowerCase().replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-")}">${esc(s.title)}</a>`).join(", ")}.</p>${guideHtml}</section>` : ""}
  <nav class="pager" aria-label="Commands">${prev ? `<a class="btn ghost" rel="prev" href="/cli/${prev.name}/">← <code>ontosys ${esc(prev.name)}</code></a>` : "<span></span>"}${next ? `<a class="btn ghost" rel="next" href="/cli/${next.name}/"><code>ontosys ${esc(next.name)}</code> →</a>` : ""}</nav>
</article>
${side}
</div>`;
    out.push({
      path: `cli/${c.name}/index.html`, priority: 0.6,
      html: page({ section: "cli", head: meta({ title: clipText(`ontosys ${c.name}: ${c.about}`, 66), description: clipText(`ontosys ${c.name}: ${c.about}. Its --help at ${PIN.tag}, and what the guide says about it.`, 160), path }) + css + ld({ "@context": "https://schema.org", "@type": "TechArticle", headline: `ontosys ${c.name}`, description: c.about, url: SITE.url + path, about: { "@type": "SoftwareApplication", name: "ontosys", softwareVersion: C.version } }), body }),
    });
  });
  return out;
}
