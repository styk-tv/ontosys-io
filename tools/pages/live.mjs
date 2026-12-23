// /live/: a repository's files, built in the visitor's tab by ontosys's own library in WebAssembly, and checked
// against the command line's build of the same files, digest by digest. The archives here were made by git when the
// site was built; the relay ontosys ships (examples/live, from 0.22.4) streams any commit of your own the same way.
// The page is written whole here, with the command line's digests already drawn; src/live/live.js runs the build.
import { esc, fmt, mb, meta, page, SITE } from "../site.mjs";
import { highlight } from "../../src/site/highlight.js";
import { digestCard } from "../../src/live/fp.js";
import { BICON } from "./query.mjs";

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
  {
    id: "set", label: "The usual fix: a set",
    about: "seen = set(b), then x in seen in place of the call to contains",
    apply: (s) => s.replace("    found = []\n    for x in a:\n        if contains(b, x):", "    found = []\n    seen = set(b)\n    for x in a:\n        if x in seen:"),
  },
];
const ICON = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  run: ICON('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>'),
  src: ICON('<path d="M7 3h7l4 4v10H7z"/><path d="M14 3v4h4M4 7v14h11"/>'),
  own: ICON('<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2h8.5A1.5 1.5 0 0 1 21 9.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/><path d="M12 11.5v5M9.5 14h5"/>'),
  disk: ICON('<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2h8.5A1.5 1.5 0 0 1 21 9.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/>'),
  relay: ICON('<rect x="3" y="5" width="18" height="6" rx="2"/><rect x="3" y="13" width="18" height="6" rx="2"/><path d="M7 8h.01M7 16h.01M11 8h6M11 16h6"/>'),
  tab: ICON('<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/><path d="M12 12l4 2.2v3.6l-4 2.2-4-2.2v-3.6z"/>'),
  cli: ICON('<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 9l3 3-3 3M12.5 15h4.5"/>'),
  eye: ICON('<path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'),
};
const arrow = (label) => `<div class="rl-arrow"><svg viewBox="0 0 64 24" aria-hidden="true"><path class="e flow" d="M2 12H52"/><path class="rl-head" d="M52 6l10 6-10 6z"/></svg><span>${label}</span></div>`;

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
  const v = esc(ctx.pin.version);
  const lines = orders.replace(/\n$/, "").split("\n").length;
  const body = `
<header class="page-head lv-head">
  <div>
    <p class="kicker">The live page · WebAssembly · a Web Worker · the browser's private file system</p>
    <h1>A repository, built in your tab</h1>
    <p class="lede">A Worker fetches a repository's files as git archived them, unpacks them as they arrive, and builds their graph with ontosys's own library in WebAssembly. The build is the command line's, byte for byte, and this page checks that digest by digest.</p>
    <p class="wasm">WebAssembly: loads when you run it</p>
  </div>
  <ul class="lv-stand" aria-label="Where this stands">
    <li class="s-run">${I.run}<span><b>What runs here.</b> <code>build(files)</code> of the npm package <code>ontosys@${v}</code>: the same ${mb(ctx.pin.wasm.bytes)} of WebAssembly the rest of this site asks with, all six grammars in it.</span></li>
    <li class="s-src">${I.src}<span><b>What it builds.</b> This site's own copies of three small repositories, each archived by git at ontosys ${v} when the site was built, since a static site cannot run git.</span></li>
    <li class="s-own">${I.own}<span><b>Your own code.</b> ${relay ? `A commit of your repositories: run <a href="#relay">the relay ontosys ships</a>. ` : ""}A folder as it is on your disk: <a href="/query/#qb-own">the query page</a> builds it here, in this tab, and asks it.</span></li>
  </ul>
</header>

<section class="sec" id="pipeline" aria-labelledby="pipe-h">
  <h2 id="pipe-h">The pipeline, running</h2>
  <p>Each stage hands the next its bytes as they come: the tar reader takes a file as soon as its last byte is unpacked, so no stage waits for the whole download. The numbers are this run's, counted as it goes. It starts by itself when it comes into view.</p>
  <div class="lv-pick" role="group" aria-label="What to build">
    ${b.map((x) => `<button type="button" class="lv-build b-${x.id}" data-build="${x.id}" aria-pressed="false"><span class="lv-bi">${BICON[x.id] || BICON.complexity}</span><span class="lv-bt"><b>${esc(x.title)}</b><small>${fmt(x.source.files)} files · ${mb(x.source.gz)} to fetch</small><small class="lv-bs" data-said>not built in this tab yet</small></span></button>`).join("\n    ")}
  </div>
  <figure class="scene lv-pipe" id="pipe"><div id="pipe-svg"></div><figcaption class="live-cap" id="pipe-cap" aria-live="polite">Waiting to come into view.</figcaption></figure>
</section>

<section class="sec" id="same" aria-labelledby="same-h">
  <h2 id="same-h">The command line's bytes</h2>
  <p>For the same files, the same project name, the same commit and the same flag for uncommitted changes, <code>build(files)</code> gives the bytes <code>ontosys build</code> writes. Each strip below is a SHA-256 digest drawn as its 32 bytes: the command line's was recorded when this site was made, and your browser's is computed here. The same bytes make the same picture.</p>
  <div class="lv-same" id="live-same">${shop.files.map((f) => digestCard({ name: f.name, bytes: f.bytes, here: null, cli: f.sha256 })).join("")}</div>
  <div class="lv-tiles" id="live-facts"><p class="note">The run's measures appear here.</p></div>
  <p class="lv-detail" id="live-detail"></p>
</section>

<section class="sec" id="change" aria-labelledby="change-h">
  <h2 id="change-h">Change it and build again</h2>
  <p>This is shop's <code>orders.py</code>, the home page's example. Change it, or take one of the edits, and build again: the Worker builds your version and answers how each function's work grows. A changed file makes the build <em>dirty</em>, and ontosys records that, so its bytes are no longer the commit's.</p>
  <div class="lv-edits" role="group" aria-label="Edits to try">
    <button type="button" class="lv-edit" data-edit="commit" aria-pressed="true"><b>The commit</b><small>orders.py as git archived it</small></button>
    ${edits.map((e) => `<button type="button" class="lv-edit" data-edit="${e.id}" aria-pressed="false"><b>${esc(e.label)}</b><small>${esc(e.about)}</small></button>`).join("\n    ")}
  </div>
  <div class="live-edit">
    <div class="sq pe" id="live-ed">
      <div class="sq-bar">
        <span class="use-lang">orders.py</span>
        <span class="sq-on" id="live-edsaid">the commit, as git archived it</span>
        <span class="sq-act"><button type="button" class="sq-run" id="live-rebuild">Build again <kbd>⌘↵</kbd></button></span>
      </div>
      <div class="sq-code">
        <pre class="sq-gut" aria-hidden="true">${Array.from({ length: lines }, (_, i) => i + 1).join("\n")}</pre>
        <div class="sq-field">
          <pre class="sq-marks" aria-hidden="true"></pre>
          <pre class="sq-hl" aria-hidden="true"><code>${highlight(orders, "py")}</code></pre>
          <textarea class="sq-ta" id="live-src" spellcheck="false" autocomplete="off" autocapitalize="off" wrap="off" rows="${lines}" aria-label="orders.py: change it, then build again">${esc(orders)}</textarea>
        </div>
      </div>
    </div>
    <div class="lv-ans">
      <div class="lv-ans-top"><div class="seg" id="live-views" role="tablist" aria-label="How the answer is shown"></div><span class="lv-ans-said">how each function's work grows, in the build made here</span></div>
      <div class="lv-fig" id="live-growth" aria-live="polite"><p class="note">Build to see the answer.</p></div>
      <div class="pn-chips" id="live-chips"></div>
      <div class="lv-delta" id="live-diff" aria-live="polite"></div>
    </div>
  </div>
  <div class="callout lv-setnote" id="live-setnote"><b>Before you try a set.</b> The usual fix, <code>seen = set(b)</code> and then <code>if x in seen</code>, does not lower the bound here: it raises it. ontosys ${v} does not yet work out what type a name holds, from its constructor or its annotation, so <code>x in seen</code> is costed as the worst of every built-in type that offers <code>in</code>. That includes a string, whose search for a substring is O(n²), so a loop of such tests is at most O(n³). The bound is sound but loose, and the answer says why: <em>__contains__ on seen: a built-in type or a repository class</em>, the worst case used.</div>
</section>

${relay ? `<section class="sec live-opts" id="relay" aria-labelledby="relay-h">
  <h2 id="relay-h">Your own repositories, through the relay</h2>
  <p>The relay is a small Node server in the ontosys repository, <a href="${relayAt}" rel="noopener"><code>${esc(relay)}</code></a>. Its page runs the same pipeline as this one, on the npm package: it keeps each build in the browser's private file system, gzipped under the digests of its files, and loads it once, so each question after the first is answered in milliseconds.</p>
  <div class="rl-flow" role="img" aria-label="Your repository on disk, read by the relay with git archive, streamed to a Worker in your browser tab, which builds it and keeps the build in the browser's private file system">
    <div class="rl-box b-disk">${I.disk}<b>your repository</b><small>on disk, at a commit</small></div>
    ${arrow("<code>git archive</code>")}
    <div class="rl-box b-relay">${I.relay}<b>the relay</b><small><code>127.0.0.1:8793</code>, in Node</small></div>
    ${arrow("streamed, as git writes it")}
    <div class="rl-box b-tab">${I.tab}<b>your browser tab</b><small>a Worker builds, and keeps the build</small></div>
  </div>
  <ul class="rl-facts">
    <li><b>Only committed content leaves.</b> The working tree, the index and uncommitted work are never read or changed.</li>
    <li><b>It writes nothing to disk,</b> not even a temporary file. If the page goes away, git is stopped.</li>
    <li><b>It builds nothing.</b> The browser builds, and keeps the build in its own private file system.</li>
  </ul>
  <div class="use-win rl-cmd"><div class="use-bar"><span class="use-lang">shell</span><button type="button" class="use-copy" data-copy="relay-cmd" hidden>Copy</button></div>
<pre class="use-code" id="relay-cmd"><code>${highlight(`git clone --branch ${ctx.pin.tag} --depth 1 ${SITE.repo}
cd ontosys
npm pack ontosys@${ctx.pin.version} && tar xzf ontosys-${ctx.pin.version}.tgz
node ${relay}/server.mjs --package package --repo mine=../your-repository
# then open http://127.0.0.1:8793/`, "sh")}</code></pre></div>
  <div class="cols2">
    <div>
      <h3 id="relay-reads-h">What it reads, and what it refuses</h3>
      <p>It answers <code class="wrap">/src/local/&lt;name&gt;.tar.gz?ref=&lt;commit&gt;&amp;path=&lt;folder&gt;</code> with that commit's <code>git archive</code>, or one folder of it, and names the commit in an <code>X-Commit</code> header. It runs <code>git archive</code> and <code>git rev-parse</code> with git's optional locks and file-system monitor turned off.</p>
      <dl class="rl-codes">
        <dt><span class="rl-code">404</span></dt><dd>a commit that does not exist, a folder not in it, or a repository it does not offer</dd>
        <dt><span class="rl-code">400</span></dt><dd>anything that could be read as an option, or climbs out of the tree</dd>
      </dl>
    </div>
    <div>
      <h3 id="relay-listens-h">Where it listens</h3>
      <p>On 127.0.0.1, port 8793, unless you say otherwise with <code>--host</code> and <code>--port</code>. Anyone who can reach it can read the committed content of the repositories it offers, so keep it on your machine or inside a container's own network. With no <code>--repo</code> it offers the repository it sits in; <code>--github</code> also relays the archive of a public GitHub repository's commit.</p>
    </div>
  </div>
  <p class="note">Tried as written with ontosys 0.22.5: the relay streamed <code>${esc(relay)}</code> at v0.22.5, and its page built those 12 files in Chrome in 220 ms, 183 ms of it inside ontosys, with 12.1 MiB of WebAssembly memory; it kept the three outputs gzipped in 50.4 KiB, and answered the same question twice, in 11 ms and then 6 ms.</p>
</section>

` : ""}<section class="sec" id="kept-apart" aria-labelledby="apart-h">
  <h2 id="apart-h">Kept apart, linked together</h2>
  <ul class="cards lv-apart">
    <li><a class="card" href="/cli/">${I.cli}<span class="tag">Command line</span><h3>Builds on your machine</h3><p><code>ontosys build</code> reads a repository from disk and writes <code>.ontosys/data/</code>. The live page reads nothing from disk.</p></a></li>
    <li><a class="card" href="/explorer/">${I.eye}<span class="tag">Explorer</span><h3>Shows one built graph</h3><p><code>ontosys serve</code> opens a graph already built, read-only, and never fetches a repository.</p></a></li>
    ${relay ? `<li><a class="card" href="#relay">${I.relay}<span class="tag">Relay · ontosys ${v}</span><h3>Streams, stores nothing</h3><p>It answers a repository and a commit with their <code>git archive</code>, as git writes it. It reads only what is committed, writes nothing to disk, and builds nothing: the browser builds, and keeps the build in its own private file system.</p></a></li>` : `<li><div class="card">${I.relay}<span class="tag">Relay · to come</span><h3>Streams, stores nothing</h3><p>The relay will answer a repository and a commit with its <code>git archive</code>, as a stream, in place of this site's copies. It keeps no copy, and the browser keeps its outputs in its own private file system.</p></div></li>`}
  </ul>
</section>

<section class="sec" id="worker" aria-labelledby="worker-h">
  <h2 id="worker-h">The Worker</h2>
  <p>Every page of this site that asks ontosys anything runs it in a module Worker of its own, so the WebAssembly never holds the page's thread. The Worker answers in the message shape fastwsp.com's Workers use, so that it can move onto <a href="https://fastwsp.com" rel="noopener">fastwsp</a>'s worker host, <code>@fastwsp/host/worker</code>, when that is published. There, each job runs in a Worker that is ended when it settles, which gives back WebAssembly memory, since it never shrinks.</p>
  <div class="seqd" role="img" aria-label="The messages between the page and the Worker: ready; load, loaded; build, progress, built; query, done">
    <div class="seqd-h"><b>the page</b><b>the Worker</b></div>
    <div class="seqd-m from"><code>{ type: "ready", version, memory }</code><small>once, when the WebAssembly has started</small></div>
    <div class="seqd-m to"><code>{ id, op: "load", build, files }</code></div>
    <div class="seqd-m from"><code>{ id, type: "loaded", files: [{ name, bytes, gz }], ms }</code></div>
    <div class="seqd-m to"><code>{ id, op: "build", build, as, options, edits }</code></div>
    <div class="seqd-m from many"><code>{ id, type: "progress", stage, … }</code><small>again and again, as each stage goes</small></div>
    <div class="seqd-m from"><code>{ id, type: "built", read, outputs: [{ name, bytes, sha256 }], ms, stored, memory }</code></div>
    <div class="seqd-m to"><code>{ id, op: "query", build, sparql, limit }</code></div>
    <div class="seqd-m from"><code>{ id, type: "done", answer, ms, memory }</code></div>
  </div>
</section>`;
  return [{
    path: "live/index.html", priority: 0.7,
    llms: { title: "The live page", about: "A repository's files built in a Web Worker by ontosys's WebAssembly, build(files), checked byte for byte against the command line's build, kept in the browser's private file system; edit the code and build again." },
    html: page({ section: "live", head: meta({ title: "ontosys live: a repository, built in your tab", description: "A Web Worker fetches a repository's files, builds their graph with ontosys's WebAssembly, the command line's bytes checked digest by digest, and keeps it in the browser's private file system. Change the code and build again.", path: "/live/" }), scripts: ["/src/live/live.js"], body }),
  }];
}
