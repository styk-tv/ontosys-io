// The side nav: the place in view is marked, and a link to "why" carries the function it names to place 2.
const links = [...document.querySelectorAll(".lab-nav a[data-place]")];
const places = links.map((a) => document.getElementById(a.dataset.place)).filter(Boolean);
if (places.length) {
  const seen = new Map();
  const mark = () => {
    let best = null;
    for (const p of places) { const r = seen.get(p); if (r && (!best || r > seen.get(best))) best = p; }
    if (!best) return;
    for (const a of links) {
      if (a.dataset.place === best.id) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
    }
  };
  const io = new IntersectionObserver((es) => { for (const e of es) seen.set(e.target, e.intersectionRatio); mark(); }, { threshold: [0, 0.1, 0.25, 0.5, 0.75, 1], rootMargin: "-80px 0px -35% 0px" });
  for (const p of places) io.observe(p);
}
