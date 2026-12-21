// ontosys in a Worker of its own, off the page's thread: the npm package `ontosys` at the site's pin, its one
// WebAssembly file served from this site. It answers the page as fastwsp.com's Workers do:
//
//   out: { type: "ready", version, memory }                       once loaded
//   in:  { id, op: "load", build, files }                         fetch a build's files (gzipped), unpack, keep
//   out: { id, type: "loaded", build, files: [{ name, bytes, gz }], ms }
//   in:  { id, op: "build", build, as, options, edits }           fetch the build's sources as git archived them,
//                                                                 unpack them as they arrive, build(files), keep the
//                                                                 outputs in the private file system by digest
//   out: { id, type: "progress", stage, … } …, then { id, type: "built", as, read, outputs, ms, stored, memory }
//   in:  { id, op: "own", as, files: [{ path, file }], named, options }   a visitor's own files (File objects, read
//                                                                 here; `named` by path only), built and held in
//                                                                 memory only: never written
//   out: { id, type: "progress", stage, … } …, then { id, type: "built", as, read, outputs, ms, memory }
//   in:  { id, op: "bytes", build, name }                         one file of a build held here
//   out: { id, type: "bytes", name, data }
//   in:  { id, op: "forget", build }                              let a build held here go
//   out: { id, type: "forgot" }
//   in:  { id, op: "query", build, sparql, limit }                a read-only SPARQL query over a build held here,
//                                                                 loaded into a store on its first question and
//                                                                 kept there (load(), ontosys 0.22.5)
//   out: { id, type: "done", answer, ms, loadMs, memory }  or  { id, type: "error", message, fatal }
import { build as buildFiles, load as loadStore, version } from "ontosys";
import init from "ontosys-glue";

// by the time this runs the package has fetched and compiled its wasm (the import awaited it): the page times the load
const wasm = await init(); // the instance the package already made: its memory is the module's own
const memory = () => wasm.memory.buffer.byteLength;
postMessage({ type: "ready", version, memory: memory() });

const builds = new Map(); // id -> Promise<{ files: Map<name, Uint8Array>, gz?: Map<name, Uint8Array>, info, ms, store? }>

// a build let go: its store gives its memory back at once
function drop(id) {
  const b = builds.get(id);
  builds.delete(id);
  b?.then((x) => { x.store?.free(); x.store = null; }, () => {});
}

// a build's store, loaded on its first question and kept: each question after it is answered without loading again
function storeOf(b) {
  if (b.store) return { store: b.store, loadMs: null };
  const t = performance.now();
  b.store = loadStore(b.files);
  return { store: b.store, loadMs: performance.now() - t };
}

// bytes kept gzipped, about a twentieth of their size, and unpacked when asked for
const squeeze = async (bytes, how) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(how)).arrayBuffer());
const pack = (bytes) => squeeze(bytes, new CompressionStream("gzip"));
const unpackBytes = (gz) => squeeze(gz, new DecompressionStream("gzip"));

// a build's file as served: gzip bytes (unpacked here), or already unpacked by a server that sent it with
// Content-Encoding (Vite's, in development); gzip's first two bytes say which
async function unpack(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status} ${res.statusText}`);
  const raw = new Uint8Array(await res.arrayBuffer());
  if (raw[0] !== 0x1f || raw[1] !== 0x8b) return { bytes: raw, gz: null };
  const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"));
  return { bytes: new Uint8Array(await new Response(stream).arrayBuffer()), gz: raw.length };
}

function load(build, names) {
  if (!builds.has(build)) {
    if (!names) throw new Error(`no build ${build} held here`);
    builds.set(build, (async () => {
      const t = performance.now();
      const files = new Map();
      const info = [];
      await Promise.all(names.map(async (n) => {
        const { bytes, gz } = await unpack(`/data/builds/${build}/${n}.gz`);
        files.set(n, bytes);
        info.push({ name: n, bytes: bytes.length, gz });
      }));
      info.sort((a, b) => names.indexOf(a.name) - names.indexOf(b.name));
      return { files, info, ms: performance.now() - t };
    })());
    builds.get(build).catch(() => builds.delete(build));
  }
  return builds.get(build);
}

// ---- the sources, as they arrive -------------------------------------------------------------------------------

// a stream's bytes, counted as they pass, told to the page now and then
function counted(stream, tell) {
  let n = 0, last = 0;
  return stream.pipeThrough(new TransformStream({
    transform(chunk, c) { n += chunk.length; const now = performance.now(); if (now - last > 40) { last = now; tell(n); } c.enqueue(chunk); },
    flush() { tell(n); },
  }));
}

// gzip or not, by its first two bytes, without reading ahead of the stream
async function gunzipIfGzip(stream) {
  const reader = stream.getReader();
  const first = await reader.read();
  const rest = new ReadableStream({
    start(c) { if (!first.done) c.enqueue(first.value); },
    async pull(c) { const r = await reader.read(); if (r.done) c.close(); else c.enqueue(r.value); },
    cancel(why) { return reader.cancel(why); },
  });
  const gz = !first.done && first.value[0] === 0x1f && first.value[1] === 0x8b;
  return { stream: gz ? rest.pipeThrough(new DecompressionStream("gzip")) : rest, gz };
}

// a tar archive (POSIX ustar, with the pax headers git archive writes), read one entry at a time as its bytes come
async function* untar(stream) {
  const reader = stream.getReader();
  const chunks = [];
  let have = 0, ended = false;
  const fill = async (n) => {
    while (have < n && !ended) { const r = await reader.read(); if (r.done) ended = true; else { chunks.push(r.value); have += r.value.length; } }
    return have >= n;
  };
  const take = (n) => {
    const out = new Uint8Array(n);
    let at = 0;
    while (at < n) {
      const c = chunks[0], k = Math.min(c.length, n - at);
      out.set(c.subarray(0, k), at); at += k;
      if (k === c.length) chunks.shift(); else chunks[0] = c.subarray(k);
    }
    have -= n;
    return out;
  };
  const text = (b, from, len) => { let end = from; while (end < from + len && b[end]) end++; return new TextDecoder().decode(b.subarray(from, end)); };
  let longName = null;
  while (await fill(512)) {
    const h = take(512);
    if (h.every((x) => x === 0)) break; // the end: a block of zeros
    const size = parseInt(text(h, 124, 12).trim() || "0", 8);
    const type = String.fromCharCode(h[156] || 48);
    const prefix = text(h, 345, 155);
    const name = longName ?? (prefix ? `${prefix}/${text(h, 0, 100)}` : text(h, 0, 100));
    longName = null;
    const padded = Math.ceil(size / 512) * 512;
    if (!(await fill(padded))) throw new Error("the archive ends inside a file");
    const body = take(padded).subarray(0, size);
    if (type === "x") { // pax: the next entry's own attributes, of which the path is the one read here
      const m = /(?:^|\n)\d+ path=([^\n]*)\n/.exec(new TextDecoder().decode(body));
      if (m) longName = m[1];
    } else if (type === "L") longName = text(body, 0, size); // GNU's long name
    else if (type === "0") yield { name, bytes: body };
    // a folder, a link, or git's global header (the commit): nothing to read
  }
  reader.cancel().catch(() => {});
}

// ---- the private file system: each output kept gzipped under the digest of its bytes, and checked when read back --

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const digest = async (bytes) => hex(await crypto.subtle.digest("SHA-256", bytes));

async function keep(outputs) {
  if (!navigator.storage?.getDirectory) return { kept: false, why: "this browser offers no private file system" };
  try {
    const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle("ontosys", { create: true });
    let bytes = 0, raw = 0;
    for (const o of outputs) {
      const gz = await pack(o.data);
      const fh = await dir.getFileHandle(o.sha256, { create: true });
      if (fh.createSyncAccessHandle) {
        const h = await fh.createSyncAccessHandle();
        h.truncate(0); h.write(gz, { at: 0 }); h.flush(); h.close();
      } else {
        const w = await fh.createWritable(); await w.write(gz); await w.close();
      }
      const back = new Uint8Array(await (await fh.getFile()).arrayBuffer());
      if ((await digest(await unpackBytes(back))) !== o.sha256) return { kept: false, why: `${o.name} read back other than written` };
      bytes += back.length; raw += o.data.length;
    }
    let held = 0, files = 0;
    for await (const [, h] of dir.entries()) if (h.kind === "file") { held += (await h.getFile()).size; files++; }
    return { kept: true, bytes, raw, held, files };
  } catch (e) {
    return { kept: false, why: e?.message || String(e) };
  }
}

async function buildHere(data, tell) {
  const ms = {};
  let t = performance.now();
  const lap = (stage) => { const now = performance.now(); ms[stage] = (ms[stage] || 0) + now - t; t = now; };
  const res = await fetch(`/data/builds/${data.build}/source.tar.gz`);
  if (!res.ok) throw new Error(`the sources of ${data.build}: ${res.status} ${res.statusText}`);
  tell({ stage: "fetch", bytes: 0 });
  const fetched = counted(res.body, (n) => tell({ stage: "fetch", bytes: n }));
  const { stream, gz } = await gunzipIfGzip(fetched);
  const unpacked = gz ? counted(stream, (n) => tell({ stage: "gunzip", bytes: n })) : stream;
  const files = new Map();
  let read = 0, last = 0;
  for await (const f of untar(unpacked)) {
    files.set(f.name, f.bytes);
    read += f.bytes.length;
    const now = performance.now();
    if (now - last > 30) { last = now; tell({ stage: "tar", files: files.size, bytes: read, name: f.name }); }
  }
  tell({ stage: "tar", files: files.size, bytes: read });
  lap("stream");
  // what the page changed, in place of what the archive holds
  const edited = [];
  for (const [path, text] of Object.entries(data.edits || {})) {
    const bytes = new TextEncoder().encode(text);
    const was = files.get(path);
    if (!was || was.length !== bytes.length || was.some((x, i) => x !== bytes[i])) edited.push(path);
    files.set(path, bytes);
  }
  const options = { ...data.options, dirty: data.options.dirty || edited.length > 0 };
  tell({ stage: "build", files: files.size });
  await new Promise((ok) => setTimeout(ok, 0)); // let the page draw the stage before the WebAssembly holds the thread
  t = performance.now();
  const out = buildFiles(files, options);
  lap("build");
  const outputs = [];
  for (const name of ["graph.nt", "complexity.nt", "build.nt"]) outputs.push({ name, data: out[name], bytes: out[name].length, sha256: await digest(out[name]) });
  lap("digest");
  tell({ stage: "opfs" });
  const stored = await keep(outputs);
  lap("opfs");
  const held = new Map(outputs.map((o) => [o.name, o.data]));
  drop(data.as);
  builds.set(data.as, Promise.resolve({ files: held, info: outputs.map(({ name, bytes }) => ({ name, bytes, gz: null })), ms: 0 }));
  return {
    as: data.as, gz, edited, options,
    read: { files: files.size, bytes: read, names: [...files.keys()] },
    outputs: outputs.map(({ name, bytes, sha256 }) => ({ name, bytes, sha256 })),
    ms, stored,
  };
}

// a visitor's own files: read from the File objects the page chose (nothing is fetched), built, and held under
// `as` until the page lets them go or is closed. The outputs are digested so the page can show what it holds, and
// are not written anywhere.
async function buildOwn(data, tell) {
  const ms = {};
  let t = performance.now();
  const lap = (stage) => { const now = performance.now(); ms[stage] = (ms[stage] || 0) + now - t; t = now; };
  drop(data.as); // the last folder goes before the next is read
  const files = new Map();
  let read = 0, last = 0, n = 0;
  for (const path of data.named || []) files.set(path, new Uint8Array(0)); // counted as not read, by name only
  for (const { path, file } of data.files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    files.set(path, bytes);
    read += bytes.length;
    n++;
    const now = performance.now();
    if (now - last > 30) { last = now; tell({ stage: "read", files: n, of: data.files.length, bytes: read, name: path }); }
  }
  tell({ stage: "read", files: data.files.length, of: data.files.length, bytes: read });
  lap("read");
  tell({ stage: "build", files: files.size });
  await new Promise((ok) => setTimeout(ok, 0));
  t = performance.now();
  const out = buildFiles(files, data.options);
  lap("build");
  const outputs = [];
  for (const name of ["graph.nt", "complexity.nt", "build.nt"]) outputs.push({ name, data: out[name], bytes: out[name].length, sha256: await digest(out[name]) });
  lap("digest");
  // loaded once, now: the questions that follow are answered from the store; the outputs are then kept gzipped,
  // for saving, and the unpacked bytes let go
  tell({ stage: "load" });
  await new Promise((ok) => setTimeout(ok, 0));
  t = performance.now();
  const held = { files: new Map(outputs.map((o) => [o.name, o.data])), info: outputs.map(({ name, bytes }) => ({ name, bytes, gz: null })), ms: 0 };
  storeOf(held);
  lap("load");
  held.gz = new Map();
  for (const o of outputs) held.gz.set(o.name, await pack(o.data));
  held.files = null;
  lap("pack");
  builds.set(data.as, Promise.resolve(held));
  return {
    as: data.as, options: data.options,
    read: { files: data.files.length, named: (data.named || []).length, bytes: read },
    outputs: outputs.map(({ name, bytes, sha256 }) => ({ name, bytes, sha256, gz: held.gz.get(name).length })),
    ms,
  };
}

onmessage = async ({ data }) => {
  const { id, op } = data;
  try {
    if (op === "own") {
      const r = await buildOwn(data, (p) => postMessage({ id, type: "progress", ...p }));
      postMessage({ id, type: "built", ...r, memory: memory() });
    } else if (op === "bytes") {
      const b = await load(data.build);
      const gz = b.gz?.get(data.name);
      const bytes = gz ? await unpackBytes(gz) : b.files?.get(data.name);
      if (!bytes) throw new Error(`no ${data.name} in ${data.build}`);
      const copy = gz ? bytes : bytes.slice();
      postMessage({ id, type: "bytes", name: data.name, data: copy }, [copy.buffer]);
    } else if (op === "forget") {
      drop(data.build);
      postMessage({ id, type: "forgot" });
    } else if (op === "load") {
      const b = await load(data.build, data.files);
      postMessage({ id, type: "loaded", build: data.build, files: b.info, ms: b.ms });
    } else if (op === "build") {
      const r = await buildHere(data, (p) => postMessage({ id, type: "progress", ...p }));
      postMessage({ id, type: "built", ...r, memory: memory() });
    } else if (op === "query") {
      const b = await load(data.build, data.files);
      const { store, loadMs } = storeOf(b);
      const t = performance.now();
      const answer = store.query(data.sparql, data.limit ? { limit: data.limit } : {});
      postMessage({ id, type: "done", answer, ms: performance.now() - t, loadMs, memory: memory() });
    } else throw new Error(`no such op: ${op}`);
  } catch (e) {
    // a trap inside the WebAssembly (out of memory, a panic) leaves the instance unfit for another call: the page
    // starts a fresh Worker for the next one
    postMessage({ id, type: "error", message: e?.message || String(e), fatal: e instanceof WebAssembly.RuntimeError });
  }
};
