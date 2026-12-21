#!/usr/bin/env node
// After a deploy: does ontosys.io serve every file of dist/, byte for byte? A GitHub Pages deploy can be reported done
// and still serve some files empty for a while, so the pages workflow asks for each file, past the CDN's cache with
// a query the site ignores, in rounds, before it calls one wrong. By hand: npm run build && npm run served [base]
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const base = (process.argv[2] || "https://ontosys.io").replace(/\/$/, "");
const fresh = process.env.GITHUB_SHA || String(Date.now());
const ROUNDS = +(process.env.SERVED_ROUNDS || 8), PAUSE = 30_000, AT_ONCE = 8;

const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const sha = (b) => createHash("sha256").update(b).digest("hex");
const files = walk(dist).map((p) => relative(dist, p).split("\\").join("/")).sort();
const built = new Map(files.map((p) => [p, readFileSync(join(dist, p))]));
// a page is served at its folder: index.html at /, graph/index.html at /graph/
const url = (p) => `${base}/${p.replace(/(^|\/)index\.html$/, "$1")}?served=${fresh}`;

// Pages may compress what it serves and fetch undoes that, so the bytes compared are the file's own. A .gz may come
// back unpacked, if it is sent with a Content-Encoding (Vite's server does that): then its unpacked bytes are compared
const ask = async (p) => {
  try {
    const r = await fetch(url(p), { headers: { "User-Agent": "ontosys.io served check" } });
    if (r.status !== 200) return `HTTP ${r.status}`;
    const body = Buffer.from(await r.arrayBuffer());
    const want = p.endsWith(".gz") && body[0] !== 0x1f ? gunzipSync(built.get(p)) : built.get(p);
    if (body.length !== want.length) return `${body.length} bytes, built ${want.length}`;
    return sha(body) === sha(want) ? null : `${body.length} bytes, other than built`;
  } catch (e) {
    return `no answer: ${e.cause?.code || e.message}`;
  }
};

let left = files, wrong = new Map();
for (let round = 1; round <= ROUNDS && left.length; round++) {
  if (round > 1) await new Promise((ok) => setTimeout(ok, PAUSE));
  wrong = new Map();
  for (let i = 0; i < left.length; i += AT_ONCE) {
    const part = left.slice(i, i + AT_ONCE);
    (await Promise.all(part.map(ask))).forEach((why, k) => { if (why) wrong.set(part[k], why); });
  }
  console.log(`round ${round}: ${left.length - wrong.size} of ${left.length} served as built`);
  left = [...wrong.keys()];
}
if (wrong.size) {
  for (const [p, why] of wrong) console.error(`${url(p).replace(/\?.*$/, "")}: ${why}`);
  console.error(`${wrong.size} of ${files.length} files are not served as built, after ${ROUNDS} rounds`);
  process.exit(1);
}
console.log(`${base} serves all ${files.length} files as built`);
