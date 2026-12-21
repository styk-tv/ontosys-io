// A SPARQL answer from ontosys as a table a person reads: IRIs by their label, with the vocabulary's terms linked to
// their entries here, growth classes as their pills, literals as they are.
import { shorten, termHref } from "./client.js";

const GL = { O1: "O(1)", OLogN: "O(log n)", ON: "O(n)", ONLogN: "O(n log n)", ON2: "O(n²)", ON3: "O(n³)", ONK: "O(nᵏ)", OExp: "O(bⁿ)" };
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function cell(t, compact) {
  if (!t) return "";
  if (t.type === "iri") {
    const g = /^https:\/\/ontosys\.io\/ns\/code#(O1|OLogN|ON|ONLogN|ON2|ON3|ONK|OExp)$/.exec(t.value);
    if (g) return `<span class="gc ${g[1]}">${GL[g[1]]}</span>`;
    const href = termHref(t.value);
    const text = t.label || shorten(t.value);
    const title = esc(t.value);
    return href ? `<a class="term-iri" href="${href}" title="${title}"><code>${esc(shorten(t.value))}</code></a>` : `<span class="term-iri" title="${title}">${esc(compact ? text : text)}</span>`;
  }
  if (t.type === "bnode") return `<span class="term-lit">_:${esc(t.value)}</span>`;
  const v = t.value.length > 400 ? t.value.slice(0, 400) + "…" : t.value;
  return `<span class="term-lit">${esc(v)}</span>`;
}

export function renderAnswer(host, answer, { compact = false, ms, memory, note } = {}) {
  if (answer.kind === "ask") {
    host.innerHTML = `<p class="empty"><b>${answer.boolean ? "Yes" : "No"}</b>: the pattern ${answer.boolean ? "is" : "is not"} in the graph.</p>`;
    return;
  }
  const vars = answer.vars;
  if (!answer.rows.length) { host.innerHTML = `<p class="empty">No rows: nothing in this build matches.</p>`; return; }
  const head = vars.map((v) => `<th>${esc(v)}</th>`).join("");
  const body = answer.rows.map((r) => `<tr>${vars.map((v) => `<td>${cell(r[v], compact)}</td>`).join("")}</tr>`).join("");
  const foot = [
    `${answer.rows.length} row${answer.rows.length === 1 ? "" : "s"}${answer.truncated ? " (capped)" : ""}`,
    ms != null ? `${ms < 1 ? "<1" : Math.round(ms)} ms in WebAssembly` : null,
    memory != null ? `${(memory / 1048576).toFixed(1)} MiB of wasm memory` : null,
    note,
  ].filter(Boolean).join(" · ");
  host.innerHTML = `<table class="tbl"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>${compact ? "" : `<p class="note answer-foot">${foot}</p>`}`;
}
