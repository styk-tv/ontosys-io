// The site's forms send from the visitor's browser straight to the author's Mautic (tools/site.mjs, FORMS). The body
// is the form as a plain URL-encoded body and nothing else: no header of its own, no JSON, no credentials, so the
// browser sends it as a simple request. Only a reply of { success: 1 } (or true) means it was taken, and only then
// does the form say thank you; Mautic's validationErrors ask the visitor to check; anything else (no reply, a reply
// that is not JSON, { success: 0 }, a refusal for sending too often, or 20 seconds without an answer) says nothing was
// sent and keeps everything the visitor typed. The button is off while a post is on its way.
const LIMIT = 20_000;

async function send(form) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), LIMIT);
  try {
    const r = await fetch(form.dataset.send, { method: "POST", body: new URLSearchParams(new FormData(form)), signal: stop.signal });
    const j = await r.json();
    if (j && (j.success === 1 || j.success === true)) return "ok";
    if (j && j.validationErrors) return "check";
    return "failed";
  } catch {
    return "failed";
  } finally {
    clearTimeout(timer);
  }
}

for (const form of document.querySelectorAll("form.contact[data-send]")) {
  const notice = form.querySelector(".notice[role=status]");
  const button = form.querySelector("button[type=submit]");
  const fields = form.querySelector(".fields");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    form.setAttribute("aria-busy", "true");
    const verdict = await send(form);
    form.removeAttribute("aria-busy");
    notice.textContent = form.dataset[verdict];
    notice.className = `notice ${verdict}`;
    notice.hidden = false;
    if (verdict === "ok") fields.hidden = true;
    else button.disabled = false;
  });
}
