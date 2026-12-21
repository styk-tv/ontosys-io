// ontosys's own code as a map of its folders: each as large as its functions, coloured by the worst growth any of them
// states. It fills in as it comes into view, then names each folder in turn; hover or focus takes over.
import { el, svg, tip, fit, fmt, esc, GLABEL } from "../site/svg.js";
import { treemap } from "../site/treemap.js";
import { whenSeen, whileSeen } from "../site/scene.js";
import data from "../data/gen/areas.json";

const host = document.getElementById("self-svg");
if (host) mount(host);

export function drawMap(host, { W = 1100, H = 380, link = true, onPick } = {}) {
  const s = svg(W, H, "ontosys's own code, folder by folder, sized by functions and coloured by the worst growth stated", host);
  const cells = treemap(data.areas, 2, 2, W - 4, H - 4, (d) => d.fns);
  const gs = cells.map((c, i) => {
    const a = c.d;
    const g = el(link ? "a" : "g", link ? { href: `/graph/#${encodeURIComponent(a.area)}`, class: "tm-cell", tabindex: 0 } : { class: "tm-cell", tabindex: 0 }, s);
    el("rect", { x: c.x + 1.5, y: c.y + 1.5, width: Math.max(0, c.w - 3), height: Math.max(0, c.h - 3), rx: 6, class: `tm-r gf-${a.worst || "none"}` }, g);
    const name = a.area.replace(/^lib\/rust\/src\//, "").replace(/^lib\/rust\//, "");
    if (c.w > 64 && c.h > 30) {
      el("text", { x: c.x + 10, y: c.y + 20, class: "t b tm-t", text: fit(name, Math.floor(c.w / 7.4)) }, g);
      if (c.h > 48) el("text", { x: c.x + 10, y: c.y + 36, class: "t s tm-s", text: `${fmt(a.fns)} functions` }, g);
      if (c.h > 66 && c.w > 120) el("text", { x: c.x + 10, y: c.y + 52, class: "t s tm-s", text: a.worst ? `worst stated ${GLABEL[a.worst]}` : "no bound stated" }, g);
    }
    const html = `<b>${esc(a.area)}</b><br>${fmt(a.fns)} functions in ${fmt(a.files)} files (${esc(a.langs.join(", "))})<br>cognitive complexity, summed: ${fmt(a.cg)}<br>worst stated growth: ${a.worst ? GLABEL[a.worst] : "none stated"} (${fmt(a.bounded)} with a bound)<br>calls: ${fmt(a.internal)} inside, ${fmt(a.out)} out, ${fmt(a.in)} in${a.top.length ? `<br>most complex: <code>${a.top.map(esc).join("</code>, <code>")}</code>` : ""}`;
    const on = (e) => { pick(i); const r = e.target.getBoundingClientRect?.() || { left: 0, top: 0 }; tip(html, e.clientX ?? r.left, e.clientY ?? r.top); };
    g.addEventListener("pointermove", on);
    g.addEventListener("focus", (e) => { pick(i); const r = g.getBoundingClientRect(); tip(html, r.left + 10, r.top + 10); });
    g.addEventListener("pointerleave", () => tip(null));
    g.addEventListener("blur", () => tip(null));
    g.classList.add("tm-hide");
    return g;
  });
  let cur = -1, user = false;
  function pick(i, auto) { if (!auto) user = true; gs.forEach((g, k) => g.classList.toggle("tm-on", k === i)); cur = i; onPick?.(cells[i]?.d); }
  whenSeen(host, () => gs.forEach((g, i) => setTimeout(() => g.classList.remove("tm-hide"), 40 * i)));
  // name each of the largest folders in turn, while nobody is pointing
  whileSeen(host, () => { if (user) return; const n = Math.min(8, gs.length); pick((cur + 1) % n, true); }, 2200);
  host.addEventListener("pointerleave", () => { user = false; });
  return { svg: s, cells, pick };
}

function mount(host) {
  const cap = document.createElement("div");
  cap.className = "scene-cap";
  host.parentElement.appendChild(cap);
  drawMap(host, { onPick: (a) => { if (!a) return; cap.innerHTML = `<b>${esc(a.area)}</b>: ${fmt(a.fns)} functions, ${fmt(a.internal)} calls inside it, ${fmt(a.out)} calls out to other folders${a.top.length ? `; its most complex function is <code>${esc(a.top[0])}</code>` : ""}.`; } });
}
