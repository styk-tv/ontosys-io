// The home page: the figures, each in its own module, and the bars that grow to their numbers.
import "./home.css";
import "./read.js";
import "./ask.js";
import "./selfmap.js";
import "./growth.js";
import { whenSeen } from "../site/scene.js";

// a bar's width is a number on the bar (data-w, in percent): set here, since the page carries no inline style
for (const table of document.querySelectorAll(".tbl")) {
  const bars = table.querySelectorAll(".grow-bar[data-w]");
  if (!bars.length) continue;
  whenSeen(table, () => bars.forEach((b, i) => setTimeout(() => { b.style.width = `${b.dataset.w}%`; }, 30 * i)));
}
