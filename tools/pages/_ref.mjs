// Helpers for the reference pages (the vocabulary, the cost catalog, the command line, the explorer, the releases,
// the licences): names and addresses of terms, the Turtle a term is declared in, small server-drawn SVG, and what
// the three live builds hold, asked once at build time through the npm package.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { esc, fmt, at, SITE } from "../site.mjs";

export const NS = {
  code: "https://ontosys.io/ns/code#",
  cx: "https://ontosys.io/ns/c#",
  ex: "http://example.org/code/",
  co: "http://codeontology.org/ontology/",
  doap: "http://usefulinc.com/ns/doap#",
  rdf: "http://www.w3.org/1999/02/22-rdf-syntax-ns#",
  rdfs: "http://www.w3.org/2000/01/rdf-schema#",
  owl: "http://www.w3.org/2002/07/owl#",
  xsd: "http://www.w3.org/2001/XMLSchema#",
  sh: "http://www.w3.org/ns/shacl#",
};
export const curie = (iri) => {
  for (const [p, ns] of Object.entries(NS)) if (iri.startsWith(ns) && /^[\w-]+$/.test(iri.slice(ns.length))) return `${p}:${iri.slice(ns.length)}`;
  return iri;
};
export const localOf = (iri) => String(iri).replace(/^.*[#/]/, "");

// a term's place on this site: /ns/<onto>/<kind>/<LocalName>/. The kind is in the path because names differ only
// by case in places (code:Build, code:build) and a case-insensitive file system would put both in one folder.
export const ontoDir = (t) => (t.onto === "narratives" ? "code" : t.onto);
export const kindDir = (kind) => (kind === "class" ? "class" : kind === "individual" ? "individual" : "property");
export const termPath = (t) => `/ns/${ontoDir(t)}/${kindDir(t.kind)}/${t.local}/`;
export const kindBadge = (kind) => `<span class="kind${kind === "object property" ? " object" : kind === "datatype property" || kind === "annotation property" ? " datatype" : kind === "individual" ? " individual" : ""}">${esc(kind)}</span>`;
// the order the figures draw kinds in, each with its own mark class (ref.css)
export const KINDS = [["class", "classes", "k-class"], ["datatype property", "datatype properties", "k-data"], ["object property", "object properties", "k-object"], ["annotation property", "annotation properties", "k-annot"], ["individual", "individuals", "k-ind"]];

export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const plural = (n, one, many = one + "s") => `${fmt(n)} ${n === 1 ? one : many}`;
export const words = (n) => (n >= 0 && n <= 12 ? ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"][n] : fmt(n));
export const day = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const clip = (s, n) => { s = String(s ?? "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, s.lastIndexOf(" ", n - 1) > n * 0.6 ? s.lastIndexOf(" ", n - 1) : n - 1) + "…" : s; };
// `code` in a one-line text (a release title, a section name) as <code>, the rest escaped
export const inline = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");
export const ld = (o) => `\n<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;
export const css = `\n<link rel="stylesheet" href="/src/ref/ref.css">`;

// ---- the Turtle files as served (public/ns/), for the statement that declares a term ----
const files = new Map();
export function ttl(root, file) {
  if (!files.has(file)) files.set(file, readFileSync(join(root, "public/ns", file), "utf8"));
  return files.get(file);
}
// the statement starting at a 1-based line: up to the line that ends it with " ."
export function statementAt(text, line) {
  const lines = text.split("\n");
  const out = [];
  for (let i = line - 1; i < lines.length && out.length < 40; i++) {
    out.push(lines[i]);
    const l = lines[i].replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(/<[^>]*>/g, "<>").replace(/#.*$/, "").trimEnd();
    if (/(^|\s)\.$/.test(l) || /"\s*\.$/.test(l) || /[\])]\s*\.$/.test(l)) break;
  }
  return out.join("\n");
}
// the header comment of a Turtle file: what the file says it is
export const headerOf = (text) => { const out = []; for (const l of text.split("\n")) { if (!l.startsWith("#")) break; out.push(l.replace(/^#\s?/, "")); } return out.join("\n").trim(); };
export const versionOf = (text) => (/owl:versionInfo\s+"([^"]+)"/.exec(text) || [])[1] || null;

// Turtle, coloured by role: the subject and objects as names, predicates in the edge colour, literals warm.
// Prefixed names of the vocabulary link to their pages (`link(curie)` returns an href or null).
export function highlight(src, link = () => null) {
  const tok = /("""[\s\S]*?"""|"(?:[^"\\]|\\.)*"(?:@[\w-]+|\^\^[\w:]+)?)|(#[^\n]*)|(<[^>\s]*>)|([A-Za-z][\w-]*:[\w-]*|:[\w-]+)|(\[|\]|\(|\)|;|,|\.(?=\s|$))|(\s+)|([^\s"<#[\]();,]+)/g;
  let state = "s", out = "", depth = 0, m;
  const name = (t, cls) => { const h = link(t); const inner = `<span class="${cls}">${esc(t)}</span>`; return h ? `<a href="${h}">${inner}</a>` : inner; };
  while ((m = tok.exec(src))) {
    const [t, str, cmt, iri, pn, punct, ws, other] = m;
    if (ws) { out += esc(ws); continue; }
    if (cmt) { out += `<span class="cm">${esc(cmt)}</span>`; continue; }
    if (punct) {
      out += esc(punct);
      if (punct === ";") state = "p";
      else if (punct === ",") state = "o";
      else if (punct === ".") state = depth ? state : "s";
      else if (punct === "[") { depth++; state = "p"; }
      else if (punct === "]") { depth--; state = "o"; }
      continue;
    }
    if (str) { out += `<span class="lit">${esc(str)}</span>`; state = state === "p" ? "o" : state; continue; }
    const word = pn || iri || other;
    if (state === "p") { out += word === "a" ? `<span class="prd">a</span>` : name(word, "prd"); state = "o"; }
    else if (state === "s") { out += name(word, "iri"); state = "p"; }
    else out += /^[\d.+-]+$/.test(word) || word === "true" || word === "false" ? `<span class="lit">${esc(word)}</span>` : name(word, "iri");
  }
  return out;
}

// where a line of an ontology file is, on GitHub at the pinned tag
export const lineAt = (file, line) => `${at(`lib/rust/ontology/${file}`)}#L${line}`;

// ---- SVG drawn on the server: a histogram of an integer property's values ----
export function histogram(dist, { label, unit = "times stated", w = 720, h = 220 } = {}) {
  const pad = { l: 52, r: 16, t: 14, b: 36 };
  const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
  const lo = Math.min(0, dist[0][0]), hi = dist[dist.length - 1][0];
  const span = hi - lo + 1;
  const ymax = Math.max(...dist.map((d) => d[1]));
  const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v)); for (const k of [1, 2, 2.5, 5, 10]) if (k * p >= v) return k * p; return 10 * p; };
  const top = nice(ymax);
  const x = (v) => pad.l + ((v - lo) / span) * pw;
  const bw = Math.max(1.2, pw / span - (pw / span > 4 ? 1.5 : 0.3));
  const y = (n) => pad.t + ph - (n / top) * ph;
  const yt = [0, top / 2, top];
  const xt = (() => { const step = nice(span / 6); const out = []; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) out.push(v); if (out[out.length - 1] !== hi && (hi - out[out.length - 1]) / span > 0.08) out.push(hi); return out; })();
  const total = dist.reduce((a, d) => a + d[1], 0);
  let s = `<svg class="hist" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">`;
  for (const v of yt) s += `<line class="grid" x1="${pad.l}" x2="${w - pad.r}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text class="t s e2" x="${pad.l - 8}" y="${(y(v) + 3.5).toFixed(1)}">${fmt(v)}</text>`;
  s += `<g class="h-bars">`;
  for (const [v, n] of dist) {
    const bh = Math.max(2, (n / top) * ph);
    s += `<rect class="h-bar" x="${(x(v) + (pw / span - bw) / 2).toFixed(2)}" y="${(pad.t + ph - bh).toFixed(1)}" width="${bw.toFixed(2)}" height="${bh.toFixed(1)}" data-tip="&lt;b&gt;${fmt(v)}&lt;/b&gt;: ${fmt(n)} ${esc(unit)} (${((n / total) * 100).toFixed(1)}%)"/>`;
  }
  s += `</g><line class="ax" x1="${pad.l}" x2="${w - pad.r}" y1="${pad.t + ph}" y2="${pad.t + ph}"/>`;
  for (const v of xt) s += `<line class="ax" x1="${(x(v) + pw / span / 2).toFixed(1)}" x2="${(x(v) + pw / span / 2).toFixed(1)}" y1="${pad.t + ph}" y2="${pad.t + ph + 5}"/><text class="t s c" x="${(x(v) + pw / span / 2).toFixed(1)}" y="${pad.t + ph + 19}">${fmt(v)}</text>`;
  s += `<text class="t s" x="${pad.l}" y="${h - 2}">value</text><text class="t s e2" x="${w - pad.r}" y="${h - 2}">bar height: ${esc(unit)}</text></svg>`;
  return s;
}
// what a distribution of [value, count] says in five numbers
export function summary(dist) {
  const n = dist.reduce((a, d) => a + d[1], 0);
  const mean = dist.reduce((a, d) => a + d[0] * d[1], 0) / n;
  let acc = 0, median = dist[0][0];
  for (const [v, c] of dist) { acc += c; if (acc >= n / 2) { median = v; break; } }
  const mode = dist.reduce((a, d) => (d[1] > a[1] ? d : a), dist[0]);
  return { n, min: dist[0][0], max: dist[dist.length - 1][0], mean, median, mode: mode[0], modeN: mode[1] };
}

// a row of a summary figure: a label, a bar of coloured segments (an SVG stretched to its cell), a count. The
// segments grow in when the figure comes into view (src/ref/ref.js).
export function barRow({ href, label, title, parts, total, max }) {
  let x = 0;
  const segs = parts.filter((p) => p.n > 0).map((p) => {
    const w = (p.n / max) * 100;
    const r = `<rect class="${p.cls}" x="${x.toFixed(3)}" y="0" width="${Math.max(0, w - 0.35).toFixed(3)}" height="10"/>`;
    x += w;
    return r;
  }).join("");
  const tag = href ? "a" : "div";
  return `<${tag} class="sb-row"${href ? ` href="${href}"` : ""}${title ? ` data-tip="${esc(esc(title))}"` : ""}><span class="sb-l">${label}</span><span class="sb-b"><svg viewBox="0 0 100 10" preserveAspectRatio="none" role="img" aria-label="${esc(parts.filter((p) => p.n).map((p) => p.title).join(", "))}"><g class="sb-g">${segs}</g></svg></span><span class="sb-n num">${fmt(total)}</span></${tag}>`;
}
export const legend = (items) => `<ul class="legend">${items.map(([cls, text]) => `<li><svg viewBox="0 0 10 10" aria-hidden="true"><rect class="${cls}" width="10" height="10" rx="2"/></svg>${text}</li>`).join("")}</ul>`;

// ---- what the three builds the browser can load hold: asked once, at build time, of the same WebAssembly ----
let liveCache = null;
export async function liveUse() {
  if (liveCache) return liveCache;
  const { ask, builds } = await import("../ask.mjs");
  const n = (t) => Number(t.value);
  liveCache = { builds: builds.map((b) => ({ id: b.id, title: b.title, about: b.about, triples: b.triples })), pred: {}, type: {}, obj: {} };
  for (const b of builds) {
    const pred = {}, type = {}, obj = {};
    for (const r of ask(b.id, `SELECT ?p (COUNT(*) AS ?n) WHERE { ?s ?p ?o } GROUP BY ?p`).rows) pred[r.p.value] = n(r.n);
    for (const r of ask(b.id, `SELECT ?t (COUNT(?s) AS ?n) WHERE { ?s a ?t } GROUP BY ?t`).rows) type[r.t.value] = n(r.n);
    for (const r of ask(b.id, `PREFIX rdf: <${NS.rdf}>\nSELECT ?o (COUNT(*) AS ?n) WHERE { ?s ?p ?o FILTER(isIRI(?o) && ?p != rdf:type && (STRSTARTS(STR(?o), "https://ontosys.io/ns/") || STRSTARTS(STR(?o), "http://example.org/code/"))) } GROUP BY ?o`).rows) obj[r.o.value] = n(r.n);
    liveCache.pred[b.id] = pred; liveCache.type[b.id] = type; liveCache.obj[b.id] = obj;
  }
  return liveCache;
}

export { esc, fmt, at, SITE };
