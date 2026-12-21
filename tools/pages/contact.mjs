// /contact/: the site's two forms, a message and a sign-up for news of releases. The page exists only once a form's
// number is set (tools/site.mjs, FORMS); until then there is no page, no link to it, and no other origin in the policy.
import { FORMS, formsOn, form, meta, page, SITE } from "../site.mjs";

export default function contact() {
  if (!formsOn) return [];
  const body = `
<header class="page-head">
  <p class="kicker">Contact</p>
  <h1>Write to ontosys</h1>
  <p class="lede">A bug, a wrong answer or a question about the graph is best asked in public, in <a href="${SITE.repo}/issues" rel="noopener">the repository's issues</a>, where the answer helps the next person too. For anything else, write here.</p>
</header>
${FORMS.message ? `<section class="sec" id="message" aria-labelledby="message-h">
  <h2 id="message-h">A message</h2>
  ${form("message")}
</section>` : ""}
${FORMS.updates ? `<section class="sec" id="updates" aria-labelledby="updates-h">
  <h2 id="updates-h">News of releases</h2>
  <p>Every release is on <a href="/changes/">the changes page</a>, from its changelog. To hear of new ones, leave your email.</p>
  ${form("updates")}
</section>` : ""}
<section class="sec" id="kept" aria-labelledby="kept-h">
  <h2 id="kept-h">What is kept</h2>
  <p>This site has no server. A form sends what you write from your browser straight to the author's own contact store, at <code>${FORMS.origin.replace(/^https:\/\//, "")}</code>, and nowhere else. It is kept only to reply to you or to tell you of releases, as the form you send says. It is not shown anywhere, nothing is sent to you because you wrote, and it is removed whenever you ask, by writing here. There are no analytics or tracking on this site.</p>
</section>`;
  return [{
    path: "contact/index.html", priority: 0.3,
    html: page({ section: "", head: meta({ title: "Contact | ontosys", description: "Write to ontosys, or leave your email to hear of new releases.", path: "/contact/" }), body }),
  }];
}
