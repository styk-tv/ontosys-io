// ontosys.io's link preview: public/og/ontosys.png, the picture every page names as og:image and twitter:image.
// It draws the home page's own example, shop's orders.py, as ontosys reads it: restock calls common, which calls
// contains in a loop, and each function's upper bound as ontosys estimates it, read from src/data/gen/home.json, the
// answer the home page shows. It names no version and no count, so it stays true from pin to pin; draw it again
// if the example or the site's look changes.
//
// npm run og     (after npm run build or npm run dev, which write src/data/gen/)
//
// It draws in the installed Chrome, headless, at 1200 × 630, with the site's own fonts and colours.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const W = 1200, H = 630;
const font = (f) => `data:font/woff2;base64,${readFileSync(join(root, "public/fonts", f)).toString("base64")}`;
const home = JSON.parse(readFileSync(join(root, "src/data/gen/home.json"), "utf8"));
const LABEL = { O1: "O(1)", OLogN: "O(log n)", ON: "O(n)", ONLogN: "O(n log n)", ON2: "O(n²)", ON3: "O(n³)", ONK: "O(nᵏ)", OExp: "O(2ⁿ)" };
const COLOR = { O1: "#2a9d8f", OLogN: "#4aa88a", ON: "#7fae6a", ONLogN: "#c9a227", ON2: "#e08a3c", ON3: "#d8613c", ONK: "#c03a4a", OExp: "#8f1d3a" };
const upper = Object.fromEntries(home.questions.find((q) => q.id === "growth").answer.rows.map((r) => [r.function.value, r.upper.value.split("#")[1]]));
for (const f of ["restock", "common", "contains"]) if (!upper[f]) throw new Error(`no upper bound for ${f} in src/data/gen/home.json`);

// the three functions, top to bottom, as they call each other
const fn = [["restock", 160], ["common", 300], ["contains", 440]];
const nodes = fn.map(([name, y]) => {
  const g = upper[name], c = COLOR[g];
  return `<g>
    <rect x="740" y="${y - 38}" width="330" height="76" rx="14" fill="#fbfcf9" stroke="#c3c9c0" stroke-width="2"/>
    <circle cx="776" cy="${y}" r="13" fill="${c}"/>
    <text x="804" y="${y + 9}" class="fn">${name}</text>
    <rect x="${1052 - 18 * LABEL[g].length - 16}" y="${y - 19}" width="${18 * LABEL[g].length + 16}" height="38" rx="19" fill="${c}"/>
    <text x="${1052 - 9 * LABEL[g].length - 8}" y="${y + 9}" class="gc">${LABEL[g]}</text>
  </g>`;
}).join("");
const edge = (y1, y2, why) => `<path d="M776 ${y1 + 40} L776 ${y2 - 46}" stroke="#6347c9" stroke-width="3" fill="none" marker-end="url(#a)"/><text x="796" y="${(y1 + y2) / 2 + 8}" class="calls">calls${why}</text>`;

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: Inter; font-weight: 400; src: url(${font("inter-latin-400-normal.woff2")}) format("woff2"); }
@font-face { font-family: Inter; font-weight: 600; src: url(${font("inter-latin-600-normal.woff2")}) format("woff2"); }
@font-face { font-family: "Space Grotesk"; font-weight: 500; src: url(${font("space-grotesk-latin-500-normal.woff2")}) format("woff2"); }
html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: #f4f5f1; }
text { font-family: Inter; fill: #14171b; }
.word { font-family: "Space Grotesk"; font-weight: 500; font-size: 46px; }
.h { font-family: "Space Grotesk"; font-weight: 500; font-size: 56px; letter-spacing: -0.01em; }
.s { font-size: 25px; fill: #3a4149; }
.url { font-size: 24px; font-weight: 600; fill: #0b766e; }
.cap { font-size: 18px; fill: #5d6670; }
.fn { font-family: "Space Grotesk"; font-weight: 500; font-size: 30px; }
.gc { font-size: 20px; font-weight: 600; fill: #fff; text-anchor: middle; }
.calls { font-size: 19px; fill: #6347c9; }
</style></head><body>
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#6347c9"/></marker></defs>
  <rect x="0" y="0" width="${W}" height="8" fill="#0b766e"/>
  <g transform="translate(72 64) scale(2)">
    <path d="M8 9 L22 7 M8 9 L12 23 M22 7 L24 21 M12 23 L24 21 M8 9 L24 21" stroke="#6347c9" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".85"/>
    <circle cx="8" cy="9" r="3.4" fill="#0b766e"/><circle cx="22" cy="7" r="2.6" fill="#0b766e"/><circle cx="12" cy="23" r="3" fill="#c2410c"/><circle cx="24" cy="21" r="3.6" fill="#0b766e"/>
  </g>
  <text x="150" y="112" class="word">ontosys</text>
  <text x="72" y="228" class="h">A repository's code,</text>
  <text x="72" y="294" class="h">as a graph you can ask</text>
  <text x="72" y="368" class="s">Every function, what it calls, and how its</text>
  <text x="72" y="404" class="s">work grows, as RDF. Asked in SPARQL at the</text>
  <text x="72" y="440" class="s">command line, in Rust, and in your browser.</text>
  <text x="72" y="560" class="url">ontosys.io</text>
  <rect x="700" y="64" width="410" height="502" rx="22" fill="#eceee8"/>
  <text x="740" y="104" class="cap">shop's orders.py, as ontosys reads it</text>
  ${edge(160, 300, "")}${edge(300, 440, ", in a loop")}
  ${nodes}
  <text x="740" y="534" class="cap">each function's upper bound, estimated</text>
</svg></body></html>`;

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
const out = join(root, "public/og/ontosys.png");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, await page.screenshot({ type: "png" }));
await browser.close();
console.log(`og: public/og/ontosys.png, restock ${upper.restock}, common ${upper.common}, contains ${upper.contains}`);
