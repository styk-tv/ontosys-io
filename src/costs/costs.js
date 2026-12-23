// /costs/: the four entries at work take turns until one is chosen, and the drawings and chips ask the filter box
// (src/ref/filter.js) for their own rows, with words such as worst:O(n²), in:python, size:receiver or has:callback.
import "./costs.css";
import { whileSeen } from "../site/scene.js";

// ---- the entries at work ---------------------------------------------------------------------------------------
const cx = document.getElementById("cx");
if (cx) {
  const tabs = [...cx.querySelectorAll("[data-cx]")];
  const panes = tabs.map((t) => document.getElementById(t.getAttribute("aria-controls")));
  let at = 0, auto = true;
  const show = (i) => {
    at = (i + tabs.length) % tabs.length;
    tabs.forEach((t, k) => { t.setAttribute("aria-selected", String(k === at)); t.tabIndex = k === at ? 0 : -1; });
    panes.forEach((p, k) => { p.hidden = k !== at; });
  };
  const stop = () => { auto = false; cx.classList.remove("auto"); };
  tabs.forEach((t, i) => t.addEventListener("click", () => { stop(); show(i); }));
  cx.querySelector(".cx-tabs").addEventListener("keydown", (e) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault(); stop(); show(at + d); tabs[at].focus();
  });
  cx.addEventListener("pointerenter", () => cx.classList.add("held"));
  cx.addEventListener("pointerleave", () => cx.classList.remove("held"));
  cx.classList.add("auto");
  let first = true;
  whileSeen(cx, () => { if (first) { first = false; return; } if (auto && !cx.classList.contains("held") && !cx.contains(document.activeElement)) show(at + 1); }, 4600);
}

// ---- the drawings and chips ask the filter -----------------------------------------------------------------------
const input = document.getElementById("filter");
if (input) {
  const FACT = /^(worst|in|size|has):/i;
  const wordsOf = () => input.value.trim().split(/\s+/).filter(Boolean);
  const chips = [...document.querySelectorAll(".fq[data-q]")];
  const mark = () => { const w = wordsOf().map((x) => x.toLowerCase()); for (const c of chips) c.setAttribute("aria-pressed", String(c.dataset.q.toLowerCase().split(" ").every((q) => w.includes(q)))); };
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-q]");
    if (!t) return;
    e.preventDefault();
    const want = t.dataset.q.split(" ");
    let words = wordsOf();
    const lower = words.map((x) => x.toLowerCase());
    if (t.classList.contains("fq") && want.every((q) => lower.includes(q.toLowerCase()))) {
      words = words.filter((x) => !want.some((q) => q.toLowerCase() === x.toLowerCase())); // a chip pressed again lets go
    } else {
      // a drawing asks afresh; a chip replaces only a word of its own kind (one worst class at a time)
      const kinds = want.map((q) => q.split(":")[0].toLowerCase());
      words = words.filter((x) => !FACT.test(x) || (!("fresh" in t.dataset) && !(kinds.includes(x.split(":")[0].toLowerCase()) && kinds[0] !== "has")));
      words.push(...want);
    }
    input.value = words.join(" ");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    if (!t.classList.contains("fq")) {
      const to = t.getAttribute("href")?.startsWith("#") && !("q" in t.dataset && t.dataset.q.includes("in:") === false) ? document.querySelector(t.getAttribute("href")) : null;
      (to && !to.hidden ? to : document.getElementById("find"))?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
  input.addEventListener("input", mark);
  mark();
}
