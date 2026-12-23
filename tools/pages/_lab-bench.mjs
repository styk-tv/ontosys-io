// The lab's bench: its five places as five small instruments, each a drawing of its idea that moves by itself (CSS only,
// in src/lab/lab.css) and a link to the place. Written at build time, so the bench is on the page before any script.
import { esc } from "../site.mjs";

const TAU = Math.PI * 2;
const poly = (n, x, y, r, turn = 0) => `M${Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + turn + (i * TAU) / n; return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`; }).join("L")}Z`;
const hex = (x, y, r) => poly(6, x, y, r, Math.PI / 6);
const tri = (x, y, r) => poly(3, x, y, r, Math.PI / 2);
const dia = (x, y, r) => poly(4, x, y, r);
const GROWTH = ["O1", "OLogN", "ON", "ONLogN", "ON2", "ON3", "ONK", "OExp"];

// 1. loops through calls: three functions in a chain, each with its loop turning; the work multiplies as it goes down
const loops = () => {
  const xs = [38, 100, 162];
  return `<line class="bn-wire" x1="${xs[0]}" y1="38" x2="${xs[2]}" y2="38"/>
  ${xs.map((x, i) => `<circle class="bn-ring k${i}" cx="${x}" cy="38" r="19"/><path class="bn-fn" d="${hex(x, 38, 11.5)}"/>`).join("")}
  <circle class="bn-dot bn-run" cx="${xs[0]}" cy="38" r="3.4"/>
  ${["n", "n²", "n³"].map((t, i) => `<text class="bn-x bn-s${i}" x="${xs[i]}" y="82" text-anchor="middle">${t}</text>`).join("")}`;
};

// 2. why no bound: an estimate climbs the growth classes until something stops it; past that, nothing is stated
const noBound = () => {
  const x = (i) => 22 + i * 22.3;
  return `<line class="bn-base" x1="${x(0)}" y1="48" x2="${x(4)}" y2="48"/><line class="bn-dash" x1="${x(4) + 12}" y1="48" x2="${x(7)}" y2="48"/>
  ${GROWTH.map((g, i) => `<circle class="bn-step gf-${g}" cx="${x(i).toFixed(1)}" cy="72" r="3.2"/>`).join("")}
  <rect class="bn-bar" x="${x(0)}" y="42" width="${(x(4) - x(0) - 10).toFixed(1)}" height="12" rx="6"/>
  <path class="bn-stop" d="${dia(x(4), 48, 11)}"/><path class="bn-stopx" d="M${x(4) - 4},44l8,8M${x(4) + 4},44l-8,8"/>
  <text class="bn-q" x="${((x(5) + x(7)) / 2 + 4).toFixed(1)}" y="36" text-anchor="middle">?</text>`;
};

// 3. resolving a call: one call the source does not settle, and every function it could mean, none of them chosen
const resolving = () => {
  const ys = [18, 48, 78];
  return `${ys.map((y, i) => `<path class="bn-cand bn-c${i}" d="M50,48 C92,48 102,${y} 146,${y}"/>`).join("")}
  <path class="bn-call" d="${tri(36, 48, 13)}"/>
  ${ys.map((y, i) => `<path class="bn-fn bn-c${i}" d="${hex(160, y, 10.5)}"/>`).join("")}`;
};

// 4. loop bounds: a loop that runs n times beside one that halves, each tick one turn of the loop
const bounds = () => {
  const x = (i) => 58 + i * 18;
  const row = (y, label, lit) => `<text class="bn-l" x="10" y="${y + 4}">${label}</text>${Array.from({ length: 8 }, (_, i) => `<rect class="bn-tick${lit.includes(i) ? ` bn-t${lit.indexOf(i)}` : " off"}" x="${(x(i) - 5).toFixed(1)}" y="${y - 7}" width="10" height="14" rx="3"/>`).join("")}`;
  return `${row(30, "n", [0, 1, 2, 3, 4, 5, 6, 7])}${row(66, "log n", [0, 1, 3, 7])}`;
};

// 5. findings: the lines of a function read one by one, and the one whose shape costs is flagged
const findings = () => {
  const L = [[24, 62], [38, 84], [52, 74], [52, 44], [24, 36]];
  return `${L.map(([x, w], i) => `<rect class="bn-line${i === 2 ? " bn-hit" : ""}" x="${x}" y="${12 + i * 15}" width="${w}" height="8" rx="4"/>`).join("")}
  <rect class="bn-scan" x="12" y="11" width="4" height="10" rx="2"/>
  <path class="bn-lead" d="M130,46 H156"/><path class="bn-flag" d="${dia(168, 46, 10.5)}"/><path class="bn-flagx" d="M168,41v6M168,50.4v.2"/>`;
};

const FIG = { loops, "no-bound": noBound, resolving, bounds, findings };

export const bench = (places) => `<nav class="bench" aria-label="The five places, each as a small instrument">
${places.map(([id, title, sub], i) => `  <a class="bench-t bench-${id}" href="#${id}">
    <svg class="bench-svg" viewBox="0 0 200 96" aria-hidden="true">${FIG[id]()}</svg>
    <span class="bench-txt"><b><i class="bench-n">${i + 1}</i>${esc(title)}</b>${esc(sub)}</span>
  </a>`).join("\n")}
</nav>`;
