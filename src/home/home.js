// The home page: the figures, each in its own module, and the bars that grow to their numbers.
import "./home.css";
import "./read.js";
import "./ask.js";
import "./selfmap.js";
import "./growth.js";
import { whenSeen } from "../site/scene.js";
import { field } from "./field.js";

const hero = document.querySelector(".hero");
if (hero) field(hero);

// the four claims' icons draw themselves in, once, when they first come into view
const claims = document.querySelector(".claims");
if (claims && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  claims.classList.add("armed");
  whenSeen(claims, () => claims.classList.add("seen"));
}

// a bar's width is a number on the bar (data-w, in percent): set here, since the page carries no inline style
for (const table of document.querySelectorAll(".tbl")) {
  const bars = table.querySelectorAll(".grow-bar[data-w]");
  if (!bars.length) continue;
  whenSeen(table, () => bars.forEach((b, i) => setTimeout(() => { b.style.width = `${b.dataset.w}%`; }, 30 * i)));
}

// "Use it": three ways in, as tabs (without this script, all three show one under another). The choice is kept for
// the next visit; arrow keys move between the tabs; each code block copies as plain text.
const use = document.getElementById("use");
if (use) {
  const tabs = [...use.querySelectorAll("[role=tab]")];
  const pick = (t, focus) => {
    for (const x of tabs) {
      const on = x === t;
      x.setAttribute("aria-selected", String(on));
      x.tabIndex = on ? 0 : -1;
      document.getElementById(x.getAttribute("aria-controls")).hidden = !on;
    }
    if (focus) t.focus();
    try { localStorage.setItem("ontosys-use", t.id); } catch {}
  };
  use.querySelector(".use-tabs").hidden = false;
  use.classList.add("tabbed");
  let first = tabs[0];
  try { first = document.getElementById(localStorage.getItem("ontosys-use")) || first; } catch {}
  pick(first, false);
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => pick(t, false));
    t.addEventListener("keydown", (e) => {
      const j = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i + tabs.length - 1) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
      if (j >= 0) { e.preventDefault(); pick(tabs[j], true); }
    });
  });
  for (const b of use.querySelectorAll(".use-copy")) {
    if (!navigator.clipboard) continue;
    b.hidden = false;
    b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(document.getElementById(b.dataset.copy).textContent); b.textContent = "Copied"; }
      catch { b.textContent = "Select it to copy"; }
      setTimeout(() => { b.textContent = "Copy"; }, 1600);
    });
  }
}
