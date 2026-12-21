// Every release: /changes/, from src/data/changes.json (lib/rust/CHANGELOG.md at the pin, cut into its sections, and
// every tag with its date and how many commits it holds). A timeline of every tag, then each release's notes.
import { meta, page, crumbs, PIN, SITE, esc, fmt, at, FORMS, form } from "../site.mjs";
import { css, ld, inline, day, plural, words, legend } from "./_ref.mjs";

const HOUR = 3600e3, DAY = 24 * HOUR;
const hm = (t) => new Date(t).toISOString().slice(11, 16);

export default function changes(ctx) {
  const { releases, tags } = ctx.changes;
  const T = tags.map((t, i) => ({ ...t, t: Date.parse(t.date), since: i ? t.commits - tags[i - 1].commits : t.commits, prev: i ? tags[i - 1].tag : null, i }));
  const relOf = (tag) => releases.find((r) => `v${r.version}` === tag || `v${r.version.replace(/\.0$/, "")}` === tag) || null;
  for (const t of T) { t.rel = relOf(t.tag); t.anchor = t.rel ? `v${t.rel.version}` : t.tag; }
  const tagOf = (r) => T.find((t) => t.rel === r);
  const last = T[T.length - 1];

  // ---- the timeline: the whole history above, its last days drawn out below ----
  const W = 1100, L = 56, R = 1080;
  const A = { y: 150, h: 96, t0: Date.UTC(new Date(T[0].t).getUTCFullYear(), new Date(T[0].t).getUTCMonth(), 1), t1: last.t + 2 * DAY };
  // the zoom: from midnight of the day the dense run of tags starts (the last gap over a week) to the last tag
  let k = T.length - 1;
  while (k > 0 && T[k].t - T[k - 1].t < 7 * DAY) k--;
  const zs = new Date(T[k].t);
  const B = { y: 340, h: 96, t0: Date.UTC(zs.getUTCFullYear(), zs.getUTCMonth(), zs.getUTCDate()), t1: Math.ceil((last.t + 2 * HOUR) / (6 * HOUR)) * 6 * HOUR };
  const xs = (P, t) => L + ((t - P.t0) / (P.t1 - P.t0)) * (R - L);
  const hmax = Math.max(...T.map((t) => t.since));
  const hh = (P, n) => Math.max(3, (n / hmax) * P.h);
  const tipOf = (t) => esc(`<b>${t.tag}</b> · ${day(t.t)}, ${hm(t.t)} UTC<br>${plural(t.since, "commit")} ${t.prev ? `since ${t.prev}` : "in all"}${t.rel ? (t.rel.title ? `<br>${inline(t.rel.title)}` : "") : "<br>no section in the changelog"}`);
  const mark = (P, t, focusable) => {
    const x = xs(P, t.t), h = hh(P, t.since);
    return `<a class="tl-mark${t.rel ? "" : " bare"}" href="#${esc(t.anchor)}" data-i="${t.i}" data-tip="${tipOf(t)}" aria-label="${esc(`${t.tag}, ${day(t.t)}: ${t.rel?.title?.replace(/`/g, "") || "no changelog section"} (${plural(t.since, "commit")})`)}"${focusable ? "" : ' tabindex="-1"'}><rect class="hit" x="${(x - 6).toFixed(1)}" y="${(P.y - h - 9).toFixed(1)}" width="12" height="${(h + 13).toFixed(1)}" rx="3"/><line class="stem" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${P.y}" y2="${(P.y - h).toFixed(1)}"/><circle class="dot" cx="${x.toFixed(1)}" cy="${(P.y - h).toFixed(1)}" r="4.5"/></a>`;
  };
  const inB = (t) => t.t >= B.t0 && t.t <= B.t1;
  // a few direct labels: the last tag, then the tallest first, never closer than 48 units to one already placed
  const labels = (P, list) => {
    const placed = [];
    const want = [...list.filter((t) => t === last), ...list.filter((t) => t !== last && (t === T[0] || t.since >= hmax / 2 || /^v\d+\.\d+(\.0)?$/.test(t.tag))).sort((a, b) => b.since - a.since)];
    for (const t of want) { const x = xs(P, t.t); if (placed.every((p) => Math.abs(p.x - x) >= 48)) placed.push({ t, x }); }
    return placed.map(({ t, x }) => `<text class="t s c" x="${x.toFixed(1)}" y="${(P.y - hh(P, t.since) - 12).toFixed(1)}">${esc(t.tag)}</text>`).join("");
  };
  const months = [];
  for (let d = new Date(A.t0); d.getTime() <= A.t1; d.setUTCMonth(d.getUTCMonth() + 1)) months.push(d.getTime());
  const sixes = [];
  for (let t = B.t0; t <= B.t1; t += 6 * HOUR) sixes.push(t);
  const grid = (P) => `<line class="ax" x1="${L}" x2="${R}" y1="${P.y}" y2="${P.y}"/>${[0.5, 1].map((f) => `<line class="grid" x1="${L}" x2="${R}" y1="${(P.y - f * P.h).toFixed(1)}" y2="${(P.y - f * P.h).toFixed(1)}"/><text class="t s e2" x="${L - 8}" y="${(P.y - f * P.h + 3.5).toFixed(1)}">${Math.round(f * hmax)}</text>`).join("")}`;
  const bx0 = xs(A, B.t0), bx1 = xs(A, B.t1);
  const svg = `<svg class="tl" viewBox="0 0 ${W} 392" role="group" aria-label="${esc(`Every tag of ontosys, ${T.length} from ${day(T[0].t)} to ${day(last.t)}; height is the commits since the tag before`)}">
  <text class="t s" x="${L}" y="20">Every tag, ${esc(day(T[0].t))} to ${esc(day(last.t))}: height is the commits since the tag before</text>
  <rect class="band" x="${bx0.toFixed(1)}" y="${A.y - A.h - 14}" width="${Math.max(3, bx1 - bx0).toFixed(1)}" height="${A.h + 14}" rx="3"/>
  ${grid(A)}
  ${months.map((m) => `<line class="ax" x1="${xs(A, m).toFixed(1)}" x2="${xs(A, m).toFixed(1)}" y1="${A.y}" y2="${A.y + 5}"/><text class="t s" x="${(xs(A, m) + 4).toFixed(1)}" y="${A.y + 18}">${new Date(m).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}</text>`).join("")}
  ${T.map((t) => mark(A, t, !inB(t))).join("")}
  ${labels(A, T.filter((t) => !inB(t)))}
  <path class="link" d="M${bx0.toFixed(1)},${A.y + 24} L${L},${B.y - B.h - 46} M${bx1.toFixed(1)},${A.y + 24} L${R},${B.y - B.h - 46}"/>
  <text class="t s" x="${L}" y="${B.y - B.h - 26}">The last ${words(Math.round((B.t1 - B.t0) / DAY))} days drawn out, ${esc(day(B.t0))} to ${esc(day(last.t))} (UTC): ${plural(T.filter(inB).length, "tag")}</text>
  ${grid(B)}
  ${sixes.map((t) => `<line class="ax" x1="${xs(B, t).toFixed(1)}" x2="${xs(B, t).toFixed(1)}" y1="${B.y}" y2="${B.y + 5}"/><text class="t s c" x="${xs(B, t).toFixed(1)}" y="${B.y + 18}">${hm(t) === "00:00" ? new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : hm(t)}</text>`).join("")}
  ${T.filter(inB).map((t) => mark(B, t, true)).join("")}
  ${labels(B, T.filter(inB))}
</svg>`;

  // ---- each release ----
  const tagUrl = (tag) => `${SITE.repo}/tree/${tag}`;
  const cmp = (a, b) => `${SITE.repo}/compare/${a}...${b}`;
  const rels = releases.map((r) => {
    const t = tagOf(r);
    const notes = ctx.md(r.body || "", { rewrite: (h) => (/^(https?:|#)/.test(h) ? h : at(h)) });
    return `<article class="rel" id="v${esc(r.version)}">${t && t.tag !== `v${r.version}` ? `<span id="${esc(t.tag)}"></span>` : ""}
  <div>
    <p class="v"><a href="#v${esc(r.version)}">${esc(r.version)}</a></p>
    <p class="d">${t ? `${esc(day(t.t))}<br>${plural(t.since, "commit")}${t.prev ? ` since ${esc(t.prev)}` : ""}` : ""}</p>
    ${t ? `<p class="links"><a href="${tagUrl(t.tag)}" rel="noopener">${esc(t.tag)}</a>${t.prev ? ` · <a href="${cmp(t.prev, t.tag)}" rel="noopener">the diff</a>` : ""}</p>` : ""}
  </div>
  <div class="md">${r.title ? `<h3>${inline(r.title)}</h3>` : ""}${notes.trim() ? notes : `<p class="rel-bare">The changelog's section for ${esc(r.version)} has no notes.</p>`}</div>
</article>`;
  }).join("\n");
  const bare = T.filter((t) => !t.rel).reverse();
  const bareHtml = bare.length ? `<section class="sec" aria-labelledby="early-h">
  <h2 id="early-h">Tags before the changelog</h2>
  <p>The changelog starts at ${esc(releases[releases.length - 1].version)}. These earlier tags have no section in it; each links to its code at the tag.</p>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Tag</th><th>Date</th><th class="r">Commits since the tag before</th></tr></thead><tbody>
  ${bare.map((t) => `<tr id="${esc(t.tag)}"><td><a href="${tagUrl(t.tag)}" rel="noopener">${esc(t.tag)}</a></td><td>${esc(day(t.t))}</td><td class="r">${t.since}</td></tr>`).join("\n  ")}
  </tbody></table></div>
</section>` : "";

  const span = Math.round((last.t - T[0].t) / DAY);
  const body = `${crumbs([["/", "ontosys"], ["/changes/", "Changes"]])}
<header class="page-head">
  <p class="kicker"><a href="${at("lib/rust/CHANGELOG.md")}" rel="noopener">lib/rust/CHANGELOG.md</a> at ${esc(PIN.tag)} · dates from the tags</p>
  <h1>Every release</h1>
  <p class="lede">${plural(T.length, "tag")} over ${fmt(span)} days, from ${esc(T[0].tag)} on ${esc(day(T[0].t))} to ${esc(last.tag)} on ${esc(day(last.t))}, and ${plural(releases.length, "section")} of release notes. Each mark is a tag, as tall as the commits since the one before; point at one for its release, and click it to read its notes.</p>
</header>
${FORMS.updates ? `<details class="sign-up"><summary>Hear of new releases</summary>${form("updates")}<p class="note">What is kept, and how to have it removed: <a href="/contact/#kept">Contact</a>.</p></details>` : ""}
<div class="stats">
  <div class="stat"><b>${T.length}</b><span>tags</span></div>
  <div class="stat"><b>${releases.length}</b><span>with release notes</span></div>
  <div class="stat"><b>${fmt(last.commits)}</b><span>commits at ${esc(last.tag)}</span></div>
  <div class="stat"><b>${T.filter(inB).length}</b><span>tags in the last ${words(Math.round((B.t1 - B.t0) / DAY))} days</span></div>
</div>
<figure class="tl-fig fig-grow" data-cap="tl-cap">
  <div class="tl-wrap">${svg}
  <p class="tl-cap" id="tl-cap" aria-live="off">Point at a tag, or move to one with the Tab key, for its release.</p></div>
</figure>
${legend([["tl-k-notes", "a release with notes"], ["tl-k-bare", "a tag the changelog has no section for"]])}
<section class="sec rels" aria-labelledby="rels-h">
  <h2 id="rels-h">The releases, newest first</h2>
${rels}
</section>
${bareHtml}`;
  return [{
    path: "changes/index.html", priority: 0.7,
    llms: { title: "Every release", about: `ontosys's ${T.length} tags on a timeline and the release notes of ${releases.length} releases, from the changelog at ${PIN.tag}` },
    html: page({ section: "changes", head: meta({ title: `Every release of ontosys, ${T[0].tag} to ${last.tag} | ontosys`, description: `ontosys's ${T.length} tags on a timeline, with the commits behind each, and the release notes of ${releases.length} releases, read from the changelog at ${PIN.tag}.`, path: "/changes/" }) + css + ld({ "@context": "https://schema.org", "@type": "SoftwareSourceCode", name: "ontosys", version: PIN.version, codeRepository: SITE.repo, url: `${SITE.url}/changes/`, dateModified: last.date }), scripts: ["/src/ref/ref.js"], body }),
  }];
}
