// A visitor's own folder as a build of the workbench: chosen or dropped, cut to what `ontosys build` reads, built in
// the Worker by the same WebAssembly, and held there in memory as `tab:own` until it is forgotten or the tab closes.
// Nothing is sent anywhere: the files go from the browser to the Worker, and the page may connect to this site only.
// This module only chooses what is read (no Worker, no page), so it runs in Node as it does here.
import { Ignorer } from "./gitignore.js";

// what a build reads, as ontosys reads it (lib/rust/src/commands/build.rs at the pin): the files git does not ignore,
// and of them the sources of its languages, Markdown for the document count, the manifests that say what an import
// names, and the repository's own cost catalog and complexity claims. Dependency and output folders, and a Go vendor
// folder, are passed over.
const SKIP = new Set(["node_modules", "target", "__pycache__", "venv", ".venv", "dist", "build", ".git", ".ontosys"]);
const LANG = { rs: "Rust", py: "Python", ts: "TypeScript", tsx: "TypeScript", js: "JavaScript", jsx: "JavaScript", mjs: "JavaScript", cjs: "JavaScript", go: "Go", c: "C", h: "C" };
const CPP = new Set(["cpp", "cc", "cxx", "c++", "hpp", "hh", "hxx", "h++", "ipp", "tpp", "cu", "cuh", "hip", "mm"]);
const MANIFESTS = new Set(["go.mod", "package.json", "Cargo.toml"]);
const OVERLAYS = new Set([".ontosys/cost-catalog.ttl", ".ontosys/claims/complexity.ttl"]);
// how much one tab is asked to hold. Measured in Chrome on a laptop at ontosys 0.22.4: 16.7 MB of Go and TypeScript
// built in 19 s and took 1.3 GiB of WebAssembly memory, and memory grows with the source; WebAssembly stops at 4 GiB,
// and a phone's tab long before. Past the limit, the command line is the tool.
const small = typeof navigator !== "undefined" && ((navigator.deviceMemory && navigator.deviceMemory < 8) || globalThis.matchMedia?.("(pointer: coarse)").matches);
export const LIMITS = { files: 3000, bytes: (small ? 12 : 24) * 1048576 };

const extOf = (name) => { const i = name.lastIndexOf("."); return i > 0 ? name.slice(i + 1) : ""; };

// [{ path, file }] as found → what a build reads, what it passes over, and why. A file a build does not read is given
// by its name only, with nothing in it: the build counts it among what it did not read, by extension, as the command
// line does, and its contents never leave the disk.
export function select(found) {
  const vendors = new Set(found.filter((f) => /(^|\/)vendor\/modules\.txt$/.test(f.path)).map((f) => f.path.slice(0, -"/modules.txt".length)));
  const passed = new Map(); // a folder passed over → how many files in it
  const take = [], other = [];
  const byLang = {};
  const pass = (dir) => passed.set(dir, (passed.get(dir) || 0) + 1);
  for (const f of found) {
    if (OVERLAYS.has(f.path)) { take.push(f); continue; }
    const parts = f.path.split("/");
    const skipAt = parts.slice(0, -1).findIndex((p, i) => SKIP.has(p) || vendors.has(parts.slice(0, i + 1).join("/")));
    if (skipAt >= 0) { pass(parts.slice(0, skipAt + 1).join("/") + "/"); continue; }
    const name = parts[parts.length - 1];
    const ext = extOf(name);
    if (LANG[ext] || ext.toLowerCase() === "md" || MANIFESTS.has(name) || CPP.has(ext.toLowerCase())) take.push({ ...f, ext, name });
    else other.push(f);
  }
  // C is read when a .c file is among them (as `ontosys init` chooses), and then its headers, and the C++ sources
  // that tell a C++ header from a C one; otherwise none of them is read
  const hasC = take.some((f) => f.ext === "c");
  const hasH = take.some((f) => f.ext === "h");
  const wanted = (f) => {
    if (f.ext === "c" || f.ext === "h") return hasC;
    if (CPP.has((f.ext || "").toLowerCase()) && !LANG[f.ext]) return hasC && hasH;
    return true;
  };
  const files = take.filter(wanted);
  const named = [...other, ...take.filter((f) => !wanted(f))].map(({ path }) => ({ path, file: null }));
  let bytes = 0;
  for (const f of files) {
    bytes += f.file.size;
    const lang = LANG[f.ext] || (f.ext?.toLowerCase() === "md" ? "Markdown" : null);
    if (lang) byLang[lang] = (byLang[lang] || 0) + 1;
  }
  const sources = Object.entries(byLang).filter(([l]) => l !== "Markdown").reduce((a, [, n]) => a + n, 0);
  return { files: files.map(({ path, file }) => ({ path, file })), named, bytes, byLang, sources, passed: [...passed].sort((a, b) => b[1] - a[1]), other: named.length };
}

const IGNORE_FILES = new Set([".gitignore", ".ignore"]);
const skippedDir = (path) => path.split("/").slice(0, -1).some((p) => SKIP.has(p));

// a folder chosen with <input webkitdirectory>: each file's path from the chosen folder, which names the project. The
// browser has listed everything in it; what git ignores is left out here, by the folder's own ignore files.
export async function fromInput(list) {
  const all = [...list];
  const root = all[0]?.webkitRelativePath.split("/")[0] || "";
  const found = all.map((file) => ({ path: file.webkitRelativePath.split("/").slice(1).join("/") || file.name, file }));
  const ig = new Ignorer();
  for (const f of found) {
    const name = f.path.split("/").pop();
    if (f.path === ".git/info/exclude") ig.add("", f.path, await f.file.text());
    else if (IGNORE_FILES.has(name) && !skippedDir(f.path)) ig.add(f.path.split("/").slice(0, -1).join("/"), name, await f.file.text());
  }
  const kept = [], left = [];
  for (const f of found) (!skippedDir(f.path) && ig.ignored(f.path) ? left : kept).push(f);
  const text = async (path) => { const f = found.find((x) => x.path === path); return f ? f.file.text() : ""; };
  const project = projectFor(root, await text(".ontosys/config.json"), await text(".git/config"));
  return { name: root, project, found: kept, ignored: { files: left.length, folders: 0 }, rules: ig.count };
}

// a folder (or files) dropped: walked as the browser offers it, never entering a folder a build passes over or git
// ignores; each folder's ignore files are read before what it holds
export async function fromDrop(items) {
  const entries = [...items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean);
  const one = entries.length === 1 && entries[0].isDirectory ? entries[0] : null;
  const found = [], skipped = [];
  const ignored = { files: 0, folders: 0 };
  const ig = new Ignorer();
  let seen = 0, project = null;
  const readAll = (dir) => new Promise((ok, no) => {
    const r = dir.createReader(), out = [];
    const more = () => r.readEntries((batch) => { if (!batch.length) ok(out); else { out.push(...batch); more(); } }, no);
    more();
  });
  const fileOf = (e) => new Promise((ok, no) => e.file(ok, no));
  const entryAt = (dir, path) => new Promise((ok) => dir.getFile(path, {}, ok, () => ok(null)));
  const textAt = async (dir, path) => { const e = dir && (await entryAt(dir, path)); return e ? (await fileOf(e)).text() : ""; };
  async function walk(e, path) {
    if (++seen > 200000) throw new Error("more than 200,000 entries: choose the folder that holds the code");
    if (e.isFile) { found.push({ path, file: await fileOf(e) }); return; }
    const kids = await readAll(e);
    if (e.name === "vendor" && kids.some((k) => k.isFile && k.name === "modules.txt")) { skipped.push(`${path}/`); return; }
    for (const k of kids) if (k.isFile && IGNORE_FILES.has(k.name)) ig.add(path, k.name, await (await fileOf(k)).text());
    if (!path) {
      const git = kids.find((k) => k.isDirectory && k.name === ".git");
      const ex = await textAt(git, "info/exclude");
      if (ex) ig.add("", ".git/info/exclude", ex);
      if (one) project = projectFor(one.name, await textAt(e, ".ontosys/config.json"), await textAt(git, "config"));
    }
    for (const k of kids) {
      const at = path ? `${path}/${k.name}` : k.name;
      if (k.isDirectory && SKIP.has(k.name)) { skipped.push(`${at}/`); continue; }
      if (ig.ignored(at, k.isDirectory)) { ignored[k.isDirectory ? "folders" : "files"]++; continue; }
      await walk(k, at);
    }
  }
  if (one) await walk(one, "");
  else for (const e of entries) await walk(e, e.name);
  return { name: one ? one.name : "", project: project || { name: "project", from: "none" }, found, skipped, ignored, rules: ig.count };
}

// the project's name in every IRI, as the command line chooses it: the one .ontosys/config.json gives, else the name
// of the repository the remote "origin" points at, else the folder's (lib/rust/src/commands/mod.rs, project_name)
export function projectFor(folder, config, gitConfig) {
  try { const p = JSON.parse(config || "{}").project; if (typeof p === "string" && p) return { name: p, from: ".ontosys/config.json" }; } catch { /* not JSON: as if absent */ }
  let origin = false;
  for (const line of (gitConfig || "").split(/\r?\n/)) {
    if (/^\s*\[/.test(line)) { origin = /^\s*\[\s*remote\s+"origin"\s*\]/i.test(line); continue; }
    const m = origin && /^\s*url\s*=\s*(.*?)\s*$/i.exec(line);
    if (m) {
      const name = m[1].replace(/^"|"$/g, "").replace(/\/+$/, "").split(/[/:]/).pop().replace(/(\.git)+$/, "");
      if (name) return { name, from: "the remote origin" };
    }
  }
  return { name: folder || "project", from: folder ? "the folder" : "none" };
}
