// What every page of ontosys.io shares: the head, the header, the footer, the policy, and the small helpers the page
// writers use. A page carries <!--frame:head-->, <!--frame:header:<section>--> and <!--frame:footer--> and the build
// puts these in their place (vite.config.js), so a page written by hand and a page written by tools/pages.mjs end up
// the same.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => JSON.parse(readFileSync(root + p, "utf8"));
export const PIN = read("src/data/pin.json");
// this site's own release, tagged v<version> in its repository at each publish
export const RELEASE = read("package.json").version;

export const SITE = {
  name: "ontosys",
  url: "https://ontosys.io",
  repo: "https://github.com/styk-tv/ontosys",
  source: "https://github.com/styk-tv/ontosys-io",
  npm: "https://www.npmjs.com/package/ontosys",
  crate: "https://crates.io/crates/ontosys",
  pypi: "https://pypi.org/project/ontosys/",
  author: "Peter Styk",
  authorUrl: "https://styk.tv",
};

// The site's forms: this site has no server, so a form posts from the visitor's browser straight to the author's
// Mautic, at neux.ai, as a plain form body (src/site/forms.js). A form is drawn, and pages may send to that origin,
// only once its Mautic form number is set here; with none set there is no form and no other origin in the policy.
export const FORMS = { origin: "https://neux.ai", path: "/bis/form/submit", message: 12, updates: 13 };
export const formsOn = Boolean(FORMS.message || FORMS.updates);

// one policy on every page: nothing loaded from another site, no inline script or style; WebAssembly may compile.
// A page that draws a form, and only such a page, may also send to the forms' one origin (FORM_CSP)
const policy = (connect) => `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src ${connect}; style-src 'self'; img-src 'self' data:; font-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'`;
export const CSP = policy("'self'");
export const FORM_CSP = policy(`'self' ${FORMS.origin}`);

export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const fmt = (n) => Number(n).toLocaleString("en-GB");
export const mb = (b) => (b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : b >= 1e3 ? `${Math.round(b / 1e3)} KB` : `${b} bytes`);
export const at = (path) => `${SITE.repo}/blob/${PIN.tag}/${path}`;

export const NAV = [
  ["graph", "/graph/", "Graph"],
  ["ns", "/ns/", "Vocabulary"],
  ["query", "/query/", "Query"],
  ["lab", "/lab/", "Lab"],
  ["costs", "/costs/", "Costs"],
  ["cli", "/cli/", "CLI"],
  ["explorer", "/explorer/", "Explorer"],
  ["live", "/live/", "Live"],
  ["changes", "/changes/", "Changes"],
];

const icon = {
  github: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>',
  theme: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>',
  mark: '<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><path class="mark-e" d="M8 9 L22 7 M8 9 L12 23 M22 7 L24 21 M12 23 L24 21 M8 9 L24 21"/><circle class="mark-n" cx="8" cy="9" r="3.4"/><circle class="mark-n" cx="22" cy="7" r="2.6"/><circle class="mark-n hot" cx="12" cy="23" r="3"/><circle class="mark-n" cx="24" cy="21" r="3.6"/></svg>',
};

export const head = (build, withForm = false) => `${build ? `<meta http-equiv="Content-Security-Policy" content="${withForm ? FORM_CSP : CSP}">\n` : ""}<meta name="color-scheme" content="light dark">
<meta name="author" content="${SITE.author}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/space-grotesk-latin-500-normal.woff2" as="font" type="font/woff2" crossorigin>
<script src="/theme.js"></script>
<link rel="stylesheet" href="/src/site/site.css">
<script type="module" src="/src/site/site.js"></script>`;

export const header = (active) => `<a class="skip" href="#main">Skip to the content</a>
<header class="site-head">
  <a class="brand" href="/" aria-label="ontosys, home">${icon.mark}<span class="brand-name">onto<b>sys</b></span><span class="brand-long">code as a graph</span></a>
  <nav class="site-nav" aria-label="Site">
    ${NAV.map(([id, href, text]) => `<a href="${href}"${id === active ? ' aria-current="page"' : ""}>${text}</a>`).join("\n    ")}
  </nav>
  <div class="head-end">
    <a class="ico" href="${SITE.repo}" rel="noopener" aria-label="ontosys on GitHub" title="ontosys on GitHub">${icon.github}</a>
    <button type="button" class="ico" id="theme" aria-label="Light or dark" title="Light or dark">${icon.theme}</button>
  </div>
</header>`;

export const footer = () => `<footer class="site-foot">
  <div class="foot-cols">
    <div>
      <p class="foot-brand">${icon.mark}<span>onto<b>sys</b> ${esc(PIN.version)}</span></p>
      <p class="foot-small">Every number on this site is ontosys's own answer at ${esc(PIN.version)} (<a href="${SITE.repo}/tree/${PIN.tag}" rel="noopener">${esc(PIN.tag)}</a>, ${esc(PIN.commit.slice(0, 12))}), asked in SPARQL through the same WebAssembly your browser runs here. Nothing is loaded from another site.</p>
    </div>
    <nav aria-label="More">
      <a href="/ns/code/">The code vocabulary</a>
      <a href="/costs/">The cost catalog</a>
      <a href="/changes/">Every release</a>
      <a href="/licenses/">Licences</a>${formsOn ? '\n      <a href="/contact/">Contact</a>' : ""}
      <a href="/llms.txt">llms.txt</a>
    </nav>
    <nav aria-label="Elsewhere">
      <a href="${SITE.repo}" rel="noopener">styk-tv/ontosys</a>
      <a href="${SITE.crate}" rel="noopener">crates.io</a>
      <a href="${SITE.npm}" rel="noopener">npm</a>
      <a href="${SITE.pypi}" rel="noopener">PyPI</a>
      <a href="${SITE.source}" rel="noopener">This site's source</a>
    </nav>
  </div>
  <p class="foot-small">MIT · © <a href="${SITE.authorUrl}" rel="noopener">${SITE.author}</a> · this site <a href="${SITE.source}/releases/tag/v${esc(RELEASE)}" rel="noopener">${esc(RELEASE)}</a> · a sibling of <a href="https://fastwsp.com" rel="noopener">fastwsp.com</a></p>
</footer>`;

// a page's own head: title, description, canonical address and the cards link previews show
export const meta = ({ title, description, path, type = "website", image = "/og/ontosys.png", alt = "ontosys: a repository's code as a graph" }) => `<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE.url}${path}">
<meta property="og:site_name" content="ontosys">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE.url}${path}">
<meta property="og:image" content="${SITE.url}${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SITE.url}${image}">`;

export const crumbs = (trail) => `<nav class="crumbs" aria-label="Breadcrumb"><ol>${trail
  .map(([href, text], i) => (i === trail.length - 1 ? `<li aria-current="page">${esc(text)}</li>` : `<li><a href="${href}">${esc(text)}</a></li>`))
  .join("")}</ol></nav>`;

// a whole page, for tools/pages.mjs: the frame fills the rest
export const page = ({ section, head: h, body, scripts = [], bodyClass = "" }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${h}
<!--frame:head-->
${scripts.map((s) => `<script type="module" src="${s}"></script>`).join("\n")}
</head>
<body${bodyClass ? ` class="${bodyClass}"` : ""}>
<!--frame:header:${section}-->
<main id="main">
${body}
</main>
<!--frame:footer-->
</body>
</html>
`;

// the growth classes, in order, as the vocabulary names them
export const GROWTH = [
  ["O1", "O(1)"], ["OLogN", "O(log n)"], ["ON", "O(n)"], ["ONLogN", "O(n log n)"], ["ON2", "O(n²)"], ["ON3", "O(n³)"], ["ONK", "O(nᵏ)"], ["OExp", "O(bⁿ)"],
];

export function frame(html, ctx, build) {
  return html
    .replace("<!--frame:head-->", head(build, /<form class="contact[^"]*"[^>]*data-send=/.test(html)))
    .replace(/<!--frame:header:([a-z]*)-->/, (_, s) => header(s))
    .replace("<!--frame:footer-->", footer());
}

// ---- the forms ---------------------------------------------------------------------------------------------------
// What each form says. The consent lines say what is kept and why, and that it is removed on request; the author
// approves their wording.
export const FORM_TEXT = {
  message: {
    consent: "Keep my name, email and message so Peter Styk can reply. They are not shown anywhere and are removed whenever I ask.",
    updates: "I would also like to hear about new releases of ontosys.",
    ok: "Thank you: your message was received.",
    send: "Send",
  },
  updates: {
    consent: "Keep my email to tell me about new releases of ontosys. It is not shown anywhere and is removed whenever I ask.",
    ok: "Thank you: your email was received.",
    send: "Keep me told",
  },
  check: "Please check what you entered, then send it again.",
  failed: "That did not go through, and nothing was sent. What you typed is still here: please try again in a minute.",
};

// one form, as Mautic reads it: its fields are mauticform[<alias>], its number twice (in the address and the body),
// and a trap a person never sees and never fills, hidden by the stylesheet and not by type="hidden", which a robot
// would skip; Mautic refuses a post whose trap is filled
export function form(kind) {
  const n = FORMS[kind];
  if (!n) return "";
  const t = FORM_TEXT[kind];
  const field = (label, input) => `<label class="field"><span>${label}</span>${input}</label>`;
  const tick = (name, text, required) => `<label class="tick"><input type="checkbox" name="mauticform[${name}]" value="1"${required ? " required" : ""}> <span>${esc(text)}</span></label>`;
  const fields = kind === "message"
    ? [
        field("Name", '<input type="text" name="mauticform[name]" maxlength="190" autocomplete="name" required>'),
        field("Email", '<input type="email" name="mauticform[email]" maxlength="190" autocomplete="email" required>'),
        field("Message", '<textarea name="mauticform[message]" rows="6" maxlength="5000" required></textarea>'),
        tick("updates", t.updates, false),
        tick("consent", t.consent, true),
      ]
    : [
        field("Email", '<input type="email" name="mauticform[email]" maxlength="190" autocomplete="email" required>'),
        tick("consent", t.consent, true),
      ];
  return `<form class="contact contact-${kind}" method="post" action="#" data-send="${esc(`${FORMS.origin}${FORMS.path}?formId=${n}&ajax=1`)}" data-ok="${esc(t.ok)}" data-check="${esc(FORM_TEXT.check)}" data-failed="${esc(FORM_TEXT.failed)}">
  <p class="notice" role="status" hidden></p>
  <noscript><p class="notice">This form needs JavaScript to send.</p></noscript>
  <input type="hidden" name="mauticform[formId]" value="${n}">
  <input type="hidden" name="mauticform[return]" value="">
  <p class="trap" aria-hidden="true"><label>Website <input type="text" name="mauticform[website_url]" tabindex="-1" autocomplete="off"></label></p>
  <div class="fields">
    ${fields.join("\n    ")}
    <p><button type="submit" class="btn">${esc(t.send)}</button></p>
  </div>
</form>`;
}
