// The SPARQL editor's markup, written at build time so the question is on the page before any script runs; the
// browser side is ./editor.js. The prefixes sit above the question, folded, and are added to it when it is sent, so
// the editor shows what the question says and Copy gives the whole of it.
import { sparqlCode } from "./highlight.js";

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const names = (prefixes) => [...prefixes.matchAll(/^\s*PREFIX\s+([\w-]*):/gim)].map((m) => `${m[1]}:`);
const gutter = (body) => Array.from({ length: Math.max(1, body.replace(/\n$/, "").split("\n").length) }, (_, i) => i + 1).join("\n");

export function editorHtml({ id, body, prefixes, on = "", run = "Run" }) {
  const n = names(prefixes);
  return `<div class="sq" id="${id}">
  <div class="sq-bar">
    <span class="use-lang">SPARQL</span>
    <button type="button" class="sq-pfx" aria-expanded="false" aria-controls="${id}-pfx" title="Declared for you, above the question">${n.length} prefixes <code>${n.map(esc).join(" ")}</code></button>
    <span class="sq-on">${on}</span>
    <span class="sq-act"><button type="button" class="use-copy sq-copy">Copy</button><button type="button" class="sq-run" id="${id}-run">${run} <kbd>⌘↵</kbd></button></span>
  </div>
  <pre class="sq-prefixes" id="${id}-pfx" hidden><code>${sparqlCode(prefixes.replace(/\n$/, ""))}</code></pre>
  <div class="sq-code">
    <pre class="sq-gut" aria-hidden="true">${gutter(body)}</pre>
    <div class="sq-field">
      <pre class="sq-hl" aria-hidden="true"><code>${sparqlCode(body)}</code></pre>
      <textarea class="sq-ta" id="${id}-ta" spellcheck="false" autocomplete="off" autocapitalize="off" wrap="off" rows="${Math.max(4, body.split("\n").length)}" aria-label="SPARQL (the prefixes above are declared for you)">${esc(body)}</textarea>
      <i class="sq-bad" hidden></i>
    </div>
  </div>
  <div class="sq-err" role="alert" hidden></div>
</div>`;
}
