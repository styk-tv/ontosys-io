// /live/: a repository's files, built in the visitor's tab by ontosys's own library in WebAssembly, and checked
// against the command line's build of the same files, digest by digest. The archives here were made by git when the
// site was built; the relay ontosys ships (examples/live, from 0.22.4) streams any commit of your own the same way.
import { esc, fmt, mb, meta, page, SITE } from "../site.mjs";

// the edits the editor offers on shop's orders.py: each a change whose effect ontosys states (the page builds them
// in the visitor's browser; nothing is asked here)
const EDITS = [
  {
    id: "sort", label: "Sort inside the loop",
    about: "found.sort() on every pass: a sort inside a loop",
    apply: (s) => s.replace("            found.append(x)\n", "            found.append(x)\n        found.sort()\n"),
  },
  {
    id: "pairs", label: "A loop inside a loop",
    about: "a new function, pairs, that walks a list once for each of its items",
    apply: (s) => s.replace("def restock(orders, stock):", "def pairs(a):\n    out = []\n    for x in a:\n        for y in a:\n            out.append((x, y))\n    return out\n\n\ndef restock(orders, stock):"),
  },
];

// the home page's question, asked of the build made in the tab
const GROWTH = `PREFIX code: <https://ontosys.io/ns/code#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
SELECT ?function ?lower ?upper (GROUP_CONCAT(?why; separator=" · ") AS ?because) WHERE {
  ?e code:estimates ?f ; code:lowerClass ?lower ; code:upperClass ?upper .
  ?f rdfs:label ?function
  OPTIONAL { ?e code:assumptionText ?why }
} GROUP BY ?function ?lower ?upper ORDER BY ?upper ?function`;

export default function live(ctx) {
  const b = ctx.builds;
  const shop = b.find((x) => x.id === "shop");
  const orders = shop.sources.find((s) => s.path === "orders.py").text;
  const edits = EDITS.map(({ id, label, about, apply }) => {
    const text = apply(orders);
    if (text === orders) throw new Error(`live: the edit "${id}" no longer applies to orders.py`);
    return { id, label, about, text };
  });
  const relay = ctx.pin.relay;
  ctx.gen("live", { orders, edits, growth: GROWTH, wasm: ctx.pin.wasm.bytes, relay: !!relay });
  const relayAt = relay && `${SITE.repo}/tree/${ctx.pin.tag}/${relay}`;
  const body = `
<header class="page-head">
  <p class="kicker">The live page · WebAssembly · a Web Worker · the browser's private file system</p>
  <h1>A repository, built in your tab</h1>
  <p class="lede">A Worker fetches a repository's files as git archived them, unpacks them as they arrive, and builds their graph with ontosys's own library in WebAssembly. The build is the command line's, byte for byte, and this page checks that digest by digest. The Worker keeps it in the browser's private file system, each file under its digest, and then you can ask it, or change the code and build again.</p>
  <p class="wasm">WebAssembly: loads when you run it</p>
</header>

<div class="callout"><b>Where this stands.</b> <code>build(files)</code> runs here: it is the npm package <code>ontosys@${esc(ctx.pin.version)}</code>, the same ${mb(ctx.pin.wasm.bytes)} of WebAssembly the rest of this site asks with, with all six grammars in it. The sources are this site's own copies of three small repositories, each archived by git at ontosys ${esc(ctx.pin.version)} when the site was built, since a static site cannot run git. ${relay ? `To build a commit of your own repositories the same way, run the relay ontosys ships, <a href="#relay"><code>${esc(relay)}</code></a>: it streams the commit's archive to a Worker as git writes it.` : "Still to come is the relay, which would stream any repository at any commit in their place."} A folder as it is on your disk needs neither: <a href="/query/#qb-own">the query page</a> builds it here, in this tab, and asks it.</div>

<section class="sec" id="pipeline" aria-labelledby="pipe-h">
  <h2 id="pipe-h">The pipeline, running</h2>
  <p>Each stage hands the next its bytes as they come: the tar reader takes a file as soon as its last byte is unpacked, so no stage waits for the whole download. The numbers under each stage are this run's, counted as it goes. It starts by itself when it comes into view.</p>
  <div class="live-pick" role="group" aria-label="What to build">
    ${b.map((x) => `<button type="button" class="chip" data-build="${x.id}" aria-pressed="false">${esc(x.title)} <small>${fmt(x.source.files)} files, ${mb(x.source.gz)}</small></button>`).join("")}
  </div>
  <figure class="scene" id="pipe"><div id="pipe-svg"></div><figcaption class="live-cap" id="pipe-cap" aria-live="polite">Waiting to come into view.</figcaption></figure>
</section>

<section class="sec" id="same" aria-labelledby="same-h">
  <h2 id="same-h">The command line's bytes</h2>
  <p>For the same files, the same project name, the same commit and the same flag for uncommitted changes, <code>build(files)</code> gives the bytes <code>ontosys build</code> writes. The command line's digests were recorded when this site was made; your browser's are computed here.</p>
  <div class="live-run" id="live-run">
    <table class="tbl live-same"><thead><tr><th>file</th><th>bytes</th><th>built here</th><th>the command line's</th><th></th></tr></thead><tbody id="live-same"><tr><td colspan="5" class="note">Nothing has been built yet.</td></tr></tbody></table>
    <table class="tbl live-facts"><tbody id="live-facts"><tr><td class="note">The run's measures appear here.</td></tr></tbody></table>
  </div>
</section>

<section class="sec" id="change" aria-labelledby="change-h">
  <h2 id="change-h">Change it and build again</h2>
  <p>This is shop's <code>orders.py</code>, the home page's example. Change it, or take one of the edits below, and build again: the Worker builds your version and answers how each function's work grows. A changed file makes the build <em>dirty</em>, and ontosys records that, so its bytes are no longer the commit's.</p>
  <div class="live-edit">
    <div class="live-code">
      <label class="live-label" for="live-src">orders.py</label>
      <textarea id="live-src" spellcheck="false" autocomplete="off" autocapitalize="off" rows="18">${esc(orders)}</textarea>
      <div class="live-tools">
        <button type="button" class="btn" id="live-rebuild">Build again</button>
        ${edits.map((e) => `<button type="button" class="btn ghost" data-edit="${e.id}" title="${esc(e.about)}">${esc(e.label)}</button>`).join("")}
        <button type="button" class="btn ghost" id="live-reset">The commit</button>
      </div>
    </div>
    <div class="live-answer">
      <p class="live-label">How each function's work grows, in the build made here</p>
      <div id="live-growth" aria-live="polite"><p class="note">Build to see the answer.</p></div>
      <p class="live-diff" id="live-diff"></p>
    </div>
  </div>
  <p class="live-note"><b>Before you try a set.</b> The usual fix, <code>seen = set(b)</code> and then <code>if x in seen</code>, does not lower the bound here: it raises it. ontosys ${esc(ctx.pin.version)} does not yet work out what type a name holds, from its constructor or its annotation, so <code>x in seen</code> is costed as the worst of every built-in type that offers <code>in</code>. That includes a string, whose search for a substring is O(n²), so a loop of such tests is at most O(n³). The bound is sound but loose, and the answer says why: <em>__contains__ on seen: a built-in type or a repository class</em>, the worst case used.</p>
</section>

${relay ? `<section class="sec live-opts" id="relay" aria-labelledby="relay-h">
  <h2 id="relay-h">Your own repositories, through the relay</h2>
  <p>The relay is a small Node server in the ontosys repository, <a href="${relayAt}" rel="noopener"><code>${esc(relay)}</code></a>. It answers <code class="wrap">/src/local/&lt;name&gt;.tar.gz?ref=&lt;commit&gt;&amp;path=&lt;folder&gt;</code> with that commit's <code>git archive</code>, or one folder of it, streamed as git writes it, and names the commit in an <code>X-Commit</code> header. Its page runs the same pipeline as this one, on the npm package: it keeps each build in the browser's private file system, gzipped under the digests of its files, and loads it once, so each question after the first is answered in milliseconds.</p>
<pre><code>git clone --branch ${esc(ctx.pin.tag)} --depth 1 ${SITE.repo}
cd ontosys
npm pack ontosys@${esc(ctx.pin.version)} &amp;&amp; tar xzf ontosys-${esc(ctx.pin.version)}.tgz
node ${esc(relay)}/server.mjs --package package --repo mine=../your-repository
# then open http://127.0.0.1:8793/</code></pre>
  <div class="cols2">
    <div>
      <h3>What it reads, and what it refuses</h3>
      <p>Only committed content leaves: it runs <code>git archive</code> and <code>git rev-parse</code> with git's optional locks and file-system monitor turned off, so the working tree, the index and uncommitted work are never read or changed. It writes nothing to disk, not even a temporary file; if the page goes away, git is stopped. A commit that does not exist, a folder not in it, or a repository it does not offer gets 404; anything that could be read as an option, or climbs out of the tree, gets 400.</p>
    </div>
    <div>
      <h3>Where it listens</h3>
      <p>On 127.0.0.1, port 8793, unless you say otherwise with <code>--host</code> and <code>--port</code>. Anyone who can reach it can read the committed content of the repositories it offers, so keep it on your machine or inside a container's own network. With no <code>--repo</code> it offers the repository it sits in; <code>--github</code> also relays the archive of a public GitHub repository's commit.</p>
    </div>
  </div>
  <p class="note">Tried as written with ontosys 0.22.5: the relay streamed <code>${esc(relay)}</code> at v0.22.5, and its page built those 12 files in Chrome in 220 ms, 183 ms of it inside ontosys, with 12.1 MiB of WebAssembly memory; it kept the three outputs gzipped in 50.4 KiB, and answered the same question twice, in 11 ms and then 6 ms.</p>
</section>

` : ""}<section class="sec" id="kept-apart" aria-labelledby="apart-h">
  <h2 id="apart-h">Kept apart, linked together</h2>
  <ul class="cards">
    <li><a class="card" href="/cli/"><span class="tag">Command line</span><h3>Builds on your machine</h3><p><code>ontosys build</code> reads a repository from disk and writes <code>.ontosys/data/</code>. The live page reads nothing from disk.</p></a></li>
    <li><a class="card" href="/explorer/"><span class="tag">Explorer</span><h3>Shows one built graph</h3><p><code>ontosys serve</code> opens a graph already built, read-only, and never fetches a repository.</p></a></li>
    ${relay ? `<li><a class="card" href="#relay"><span class="tag">Relay · ontosys ${esc(ctx.pin.version)}</span><h3>Streams, stores nothing</h3><p>It answers a repository and a commit with their <code>git archive</code>, as git writes it. It reads only what is committed, writes nothing to disk, and builds nothing: the browser builds, and keeps the build in its own private file system.</p></a></li>` : `<li><div class="card"><span class="tag">Relay · to come</span><h3>Streams, stores nothing</h3><p>The relay will answer a repository and a commit with its <code>git archive</code>, as a stream, in place of this site's copies. It keeps no copy, and the browser keeps its outputs in its own private file system.</p></div></li>`}
  </ul>
</section>

<section class="sec" id="worker" aria-labelledby="worker-h">
  <h2 id="worker-h">The Worker</h2>
  <p>Every page of this site that asks ontosys anything runs it in a module Worker of its own, so the WebAssembly never holds the page's thread. The Worker answers in the message shape fastwsp.com's Workers use, so that it can move onto <a href="https://fastwsp.com" rel="noopener">fastwsp</a>'s worker host, <code>@fastwsp/host/worker</code>, when that is published. There, each job runs in a Worker that is ended when it settles, which gives back WebAssembly memory, since it never shrinks.</p>
<pre><code>// the messages the Worker answers
out: { type: "ready", version, memory }
in:  { id, op: "load", build, files }                    → { id, type: "loaded", files: [{ name, bytes, gz }], ms }
in:  { id, op: "build", build, as, options, edits }      → { id, type: "progress", stage, … } …
                                                         → { id, type: "built", read, outputs: [{ name, bytes, sha256 }], ms, stored, memory }
in:  { id, op: "query", build, sparql, limit }           → { id, type: "done", answer, ms, memory }</code></pre>
</section>`;
  return [{
    path: "live/index.html", priority: 0.7,
    llms: { title: "The live page", about: "A repository's files built in a Web Worker by ontosys's WebAssembly, build(files), checked byte for byte against the command line's build, kept in the browser's private file system; edit the code and build again." },
    html: page({ section: "live", head: meta({ title: "ontosys live: a repository, built in your tab", description: "A Web Worker fetches a repository's files, builds their graph with ontosys's WebAssembly, the command line's bytes checked digest by digest, and keeps it in the browser's private file system. Change the code and build again.", path: "/live/" }), scripts: ["/src/live/live.js"], body }),
  }];
}
