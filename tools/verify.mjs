#!/usr/bin/env node
// The gate between build and deploy (npm run build && npm run verify). It stops the deploy unless:
//   - the ontosys installed is the version package.json pins and src/data was read at, and dist/ carries its
//     WebAssembly byte for byte, once;
//   - every page has the Content-Security-Policy, runs no inline script and sets no inline style, loads no
//     script or stylesheet from another origin, and offers no mailto: link;
//   - every address a page links to on this site is built, and the sitemap names every page and only those;
//   - the site names itself one way only, https://ontosys.io: no other host under ontosys.io, and never plain http;
//   - nothing private went out: no local path or private working note, in any file, gzipped or not.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const json = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const sha = (b) => createHash("sha256").update(b).digest("hex");
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const fails = [];
const fail = (m) => fails.push(m);

if (!existsSync(dist)) { console.error("FAIL no dist/: run npm run build first"); process.exit(1); }
const files = walk(dist).map((p) => relative(dist, p).split("\\").join("/")).sort();
const has = new Set(files);

// the pin: package.json, the installed package and the data the pages were written from name one version
const want = json("package.json").dependencies.ontosys;
const installed = json("node_modules/ontosys/package.json").version;
const pin = json("src/data/pin.json");
if (installed !== want) fail(`installed ontosys ${installed}, package.json pins ${want}`);
if (pin.version !== want) fail(`src/data is of ontosys ${pin.version}, package.json pins ${want} (npm run data)`);

// the WebAssembly: one file, the bytes npm published, the bytes src/data/pin.json recorded
const npmWasm = readFileSync(join(root, "node_modules/ontosys/pkg/ontosys_bg.wasm"));
const wasms = files.filter((f) => f.endsWith(".wasm"));
if (wasms.length !== 1) fail(`expected one .wasm in dist, found ${wasms.length}: ${wasms.join(", ")}`);
const served = wasms[0] && readFileSync(join(dist, wasms[0]));
if (served && sha(served) !== sha(npmWasm)) fail(`${wasms[0]} differs from node_modules/ontosys/pkg/ontosys_bg.wasm`);
if (sha(npmWasm) !== pin.wasm.sha256) fail(`the installed wasm is not the one src/data/pin.json recorded (${pin.wasm.sha256.slice(0, 12)}…)`);

// every page: the policy, nothing inline, nothing from elsewhere
const pages = files.filter((f) => f.endsWith(".html"));
const at = (f) => "/" + f.replace(/(^|\/)index\.html$/, "$1");
const links = new Map(); // address → first page that links to it
for (const f of pages) {
  const html = readFileSync(join(dist, f), "utf8");
  if (!html.includes('http-equiv="Content-Security-Policy"')) fail(`${f}: no Content-Security-Policy`);
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/\bsrc=/.test(m[1])) continue;
    if (/type="application\/ld\+json"/.test(m[1])) { try { JSON.parse(m[2]); } catch { fail(`${f}: structured data that is not JSON`); } continue; }
    if (m[2].trim()) fail(`${f}: an inline script, which the policy refuses`);
  }
  if (/<style\b/.test(html)) fail(`${f}: a <style> element, which the policy refuses`);
  if (/href="mailto:/i.test(html)) fail(`${f}: a mailto: link; contact goes through the site's form`);
  // a form sends only where the policy lets it, carries its number twice and the same, a trap a person never sees
  // (hidden by the stylesheet, not by type="hidden"), and a consent that must be ticked; and the policy lets a page
  // send to another origin only when it has such a form
  const policy = (/http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(html) || [])[1] || "";
  const connect = ((/connect-src ([^;]*)/.exec(policy) || [])[1] || "").split(/\s+/).filter((x) => x && x !== "'self'");
  const forms = [...html.matchAll(/<form class="contact[^"]*"[^>]*data-send="([^"]*)"[^>]*>([\s\S]*?)<\/form>/g)];
  for (const [, send, inner] of forms) {
    const url = new URL(send.replace(/&amp;/g, "&"));
    if (!connect.includes(url.origin)) fail(`${f}: a form sends to ${url.origin}, which the policy does not let it`);
    const id = (/name="mauticform\[formId\]" value="(\d+)"/.exec(inner) || [])[1];
    if (!id || url.searchParams.get("formId") !== id || url.searchParams.get("ajax") !== "1") fail(`${f}: a form's number is not the same in its address and its body`);
    if (!/<p class="trap" aria-hidden="true"><label>[^<]*<input type="text" name="mauticform\[website_url\]" tabindex="-1"/.test(inner)) fail(`${f}: a form without its trap, or with a trap a robot would skip`);
    if (!/name="mauticform\[consent\]" value="1" required/.test(inner)) fail(`${f}: a form without a consent that must be ticked`);
    if (!/name="mauticform\[return\]" value=""/.test(inner)) fail(`${f}: a form without its empty return`);
  }
  if (!forms.length && connect.length) fail(`${f}: the policy lets the page send to ${connect.join(", ")}, and it has no form`);
  if (/\sstyle="/.test(html)) fail(`${f}: a style attribute, which the policy refuses`);
  for (const m of html.matchAll(/<(script|link)\b[^>]*>/g)) {
    if (/rel="(canonical|alternate|license)"/.test(m[0])) continue; // a name, not a load
    if (/\b(src|href)="(https?:)?\/\//.test(m[0])) fail(`${f}: loads ${m[0]} from another origin`);
  }
  for (const m of html.matchAll(/\b(?:href|src)="(\/[^"#?]*)/g)) if (!m[1].startsWith("//") && !links.has(m[1])) links.set(m[1], f);
}

// every address on this site a page names is built: a file, or a folder with its index.html
const built = (a) => { const p = decodeURIComponent(a).replace(/^\//, ""); return has.has(p) || has.has(p.replace(/\/?$/, "/index.html").replace(/^\//, "")); };
const broken = [...links].filter(([a]) => !built(a));
for (const [a, from] of broken.slice(0, 25)) fail(`${from}: links to ${a}, which is not built`);
if (broken.length > 25) fail(`… and ${broken.length - 25} more addresses not built`);

// the sitemap names every page there is to find, and nothing that is not built
const sitemap = has.has("sitemap.xml") ? readFileSync(join(dist, "sitemap.xml"), "utf8") : (fail("no sitemap.xml"), "");
const locs = [...sitemap.matchAll(/<loc>https:\/\/ontosys\.io(\/[^<]*)<\/loc>/g)].map((m) => m[1]);
for (const l of locs) if (!built(l)) fail(`sitemap.xml names ${l}, which is not built`);
const named = new Set(locs);
for (const f of pages) if (f !== "404.html" && !named.has(at(f))) fail(`${f} is built and not in sitemap.xml`);
if (!has.has("404.html")) fail("no 404.html");
if (!has.has("og/ontosys.png")) fail("no og/ontosys.png, which every page names as its picture (npm run og)");

// nothing private: local paths, private working notes and specifications, and, where a maintainer keeps one, the
// names in .private-patterns (one regular expression a line, ignored by git, so the names are never published here)
const PRIVATE = [/(^|[^\w.-])\/Users\/\w/, /(^|[^\w.-])\/home\/\w/, /\/var\/folders\//, /\/private\/tmp\//, /_WIP\/\w/, /\bSPEC\.[A-Za-z]/, /\b[a-z]+\.localhost\b/];
const own = join(root, ".private-patterns");
if (existsSync(own)) for (const line of readFileSync(own, "utf8").split("\n")) if (line.trim() && !line.startsWith("#")) PRIVATE.push(new RegExp(line.trim()));
const TEXT = /\.(html|js|mjs|css|json|jsonl|jsonld|txt|xml|md|ttl|nt|svg)$/;
let scanned = 0;
for (const f of files) {
  let body;
  if (f.endsWith(".gz")) body = gunzipSync(readFileSync(join(dist, f))).toString("utf8");
  else if (TEXT.test(f)) body = readFileSync(join(dist, f), "utf8");
  else continue;
  scanned++;
  const other = body.match(/(?<![\w.-])(?:[a-z0-9-]+\.)+ontosys\.io\b/i);
  if (other) fail(`${f}: names ${other[0]}; the site is https://ontosys.io and nothing under it`);
  if (/http:\/\/ontosys\.io\b/i.test(body)) fail(`${f}: names http://ontosys.io; the site is served over https only`);
  for (const re of PRIVATE) { const m = body.match(re); if (m) fail(`${f}: carries ${JSON.stringify(m[0])}, which is private`); }
}

if (fails.length) {
  for (const m of fails) console.error(`FAIL ${m}`);
  console.error(`${fails.length} failures`);
  process.exit(1);
}
console.log(`ok ontosys ${want}: ${wasms[0]} sha256 ${sha(served)}, same as npm; ${pages.length} pages under the policy, ${links.size} addresses all built, ${locs.length} in the sitemap; ${scanned} files hold nothing private`);
