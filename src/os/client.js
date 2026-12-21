// The page's side of the ontosys Worker: one Worker per page, started on first use. `ready` resolves to
// { version, loadMs, memory }; `ask(build, sparql, { limit })` to { answer, ms, memory }; `load(build)` to the build's
// files as fetched; `build(id, { edits, onProgress })` builds the build's sources in the Worker and resolves to what
// it read, made and kept, and the build it made is then asked as `tab:<id>`. `own(files, options)` builds a visitor's
// own files (File objects) in the Worker and holds the result as `tab:own`, in memory only; `bytes(build, name)` gives
// one of a held build's files, `forget(build)` lets it go. Every element with class "wasm" on the page says what state
// it is in.
import BUILDS from "../data/builds.json";

export const builds = Object.fromEntries(BUILDS.map((b) => [b.id, b]));
let worker = null, ready = null, seq = 0;
const waiting = new Map();

function status(text, cls) {
  for (const e of document.querySelectorAll(".wasm")) { e.textContent = text; e.classList.remove("ready", "failed"); if (cls) e.classList.add(cls); }
}

function start() {
  if (worker) return ready;
  status("WebAssembly: loading…");
  const t0 = performance.now();
  worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module", name: "ontosys" });
  ready = new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) => {
      if (data.type === "ready") {
        data.loadMs = performance.now() - t0;
        status(`WebAssembly: ontosys ${data.version}, loaded from this site in ${Math.round(data.loadMs)} ms, in a Worker`, "ready");
        resolve(data);
        return;
      }
      const w = waiting.get(data.id);
      if (!w) return;
      if (data.type === "progress") { w.progress?.(data); return; }
      waiting.delete(data.id);
      if (data.type === "error") { w.reject(new Error(data.message)); if (data.fatal) restart(); } else w.resolve(data);
    };
    worker.onerror = (e) => { e.preventDefault?.(); status("WebAssembly: could not start (" + (e.message || "this browser cannot run module Workers") + ")", "failed"); reject(new Error(e.message)); };
  });
  return ready;
}

// after a trap in the WebAssembly, the instance is not asked again: the next call starts a fresh Worker, which holds
// none of the builds made in this one
function restart() {
  worker?.terminate();
  worker = null; ready = null;
  for (const [, w] of waiting) w.reject(new Error("the WebAssembly stopped; it starts again on the next question"));
  waiting.clear();
  status("WebAssembly: stopped after an error, and starts again on the next question", "failed");
}

function send(msg, progress, transfer) {
  return start().then(() => new Promise((resolve, reject) => {
    const id = ++seq;
    waiting.set(id, { resolve, reject, progress });
    worker.postMessage({ id, ...msg }, transfer || []);
  }));
}

const names = (build) => {
  if (build.startsWith("tab:")) return undefined; // made in the Worker, and held there
  const b = builds[build];
  if (!b) throw new Error(`no build named ${build}`);
  return b.files.map((f) => f.name);
};
export const os = {
  get ready() { return start(); },
  load: (build) => send({ op: "load", build, files: names(build) }),
  ask: (build, sparql, { limit } = {}) => send({ op: "query", build, files: names(build), sparql, limit }),
  build: (build, { edits = null, onProgress } = {}) => {
    const b = builds[build];
    if (!b?.source) throw new Error(`no sources for ${build}`);
    const { project, commit, dirty } = b.source;
    return send({ op: "build", build, as: `tab:${build}`, options: { project, commit, dirty }, edits }, onProgress);
  },
  own: (files, named, options, { onProgress } = {}) => send({ op: "own", as: "tab:own", files, named: named.map((f) => f.path), options }, onProgress),
  bytes: (build, name) => send({ op: "bytes", build, name }),
  forget: (build) => (worker ? send({ op: "forget", build }) : Promise.resolve()),
};

// the prefixes every question on the site starts from
export const PREFIXES = `PREFIX code: <https://ontosys.io/ns/code#>
PREFIX co: <http://codeontology.org/ontology/>
PREFIX ex: <http://example.org/code/>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
`;

// a term of an answer, as text a person reads
export function show(t) {
  if (!t) return "";
  if (t.type === "iri") return t.label || shorten(t.value);
  if (t.type === "bnode") return `_:${t.value}`;
  return t.value;
}
export function shorten(iri) {
  return iri
    .replace("https://ontosys.io/ns/code#", "code:")
    .replace("https://ontosys.io/ns/c#", "cx:")
    .replace("http://codeontology.org/ontology/", "co:")
    .replace("http://example.org/code/", "ex:")
    .replace("http://www.w3.org/2000/01/rdf-schema#", "rdfs:")
    .replace("http://www.w3.org/1999/02/22-rdf-syntax-ns#", "rdf:")
    .replace("http://www.w3.org/2001/XMLSchema#", "xsd:")
    .replace(/^http:\/\/example\.org\/data\/project\/[^/]+\/file\//, "…/");
}
// where a vocabulary IRI opens on this site
export function termHref(iri) {
  const m = /^https:\/\/ontosys\.io\/ns\/(code|c)#(.+)$/.exec(iri);
  return m ? `/ns/${m[1]}/#${m[2]}` : null;
}
