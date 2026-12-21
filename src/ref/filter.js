// A filter box over a list the server wrote whole: <input data-filter="#list"> narrows the [data-find] items under
// #list to those holding every word typed, hides a [data-group] with nothing left in it, and says how many remain.
// ?q=word in the address fills it in.
for (const input of document.querySelectorAll("input[data-filter]")) {
  const host = document.querySelector(input.dataset.filter);
  if (!host) continue;
  const items = [...host.querySelectorAll("[data-find]")];
  const groups = [...host.querySelectorAll("[data-group]")].reverse();
  const out = document.getElementById(input.getAttribute("aria-describedby") || "");
  const empty = host.querySelector("[data-empty]");
  const noun = host.dataset.noun || "items";
  const run = () => {
    const words = input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let n = 0;
    for (const it of items) {
      const show = words.every((w) => it.dataset.find.includes(w));
      it.hidden = !show;
      if (show) n++;
    }
    for (const g of groups) g.hidden = words.length > 0 && !g.querySelector("[data-find]:not([hidden])");
    if (out) out.textContent = words.length ? `${n.toLocaleString("en-GB")} of ${items.length.toLocaleString("en-GB")} ${noun}` : `${items.length.toLocaleString("en-GB")} ${noun}`;
    if (empty) empty.hidden = n > 0;
  };
  input.addEventListener("input", run);
  input.addEventListener("keydown", (e) => { if (e.key === "Escape") { input.value = ""; run(); } });
  const q = new URLSearchParams(location.search).get("q");
  if (q) { input.value = q; run(); }
}
