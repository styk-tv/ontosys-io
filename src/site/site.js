// Every page: the light-or-dark switch. Pages with figures import ./svg.js and ./scene.js themselves.
const theme = document.getElementById("theme");
if (theme) {
  theme.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("ontosys-theme", next); } catch {}
  });
}

// a page with a form loads what sends it
if (document.querySelector("form.contact[data-send]")) import("./forms.js");

// A box that scrolls on its own (a long table, an answer) does not take the page's wheel: scrolling over it scrolls
// the page, until a click inside turns it on; it lets go when the pointer leaves it, or on Escape. A tip says so the
// first time the page scrolls past one. Touch, keyboards and the box's own scrollbar work as they always do.
{
  let on = null, tipEl = null, tipTimer = 0, target = null, settle = 0;
  const own = (n) => n.closest("textarea, select, input, [contenteditable], [data-wheel='own']");
  const scroller = (start) => {
    for (let n = start; n && n !== document.body && n.nodeType === 1; n = n.parentElement) {
      if (n.scrollHeight <= n.clientHeight + 1) continue;
      const oy = getComputedStyle(n).overflowY;
      if (oy === "auto" || oy === "scroll") return n;
    }
    return null;
  };
  const say = (x, y) => {
    if (!tipEl) { tipEl = document.createElement("div"); tipEl.className = "wheel-tip"; tipEl.setAttribute("role", "status"); tipEl.textContent = "Click inside to scroll this box"; document.body.appendChild(tipEl); }
    tipEl.style.left = `${Math.min(x + 14, innerWidth - 230)}px`; tipEl.style.top = `${y + 16}px`;
    tipEl.classList.add("show"); clearTimeout(tipTimer); tipTimer = setTimeout(() => tipEl.classList.remove("show"), 1400);
  };
  const off = () => { if (on) { on.classList.remove("wheel-on"); on = null; } };
  document.addEventListener("wheel", (e) => {
    if (e.defaultPrevented || e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    const box = scroller(e.target);
    if (!box || box === on || own(e.target) || box.closest(".term-side")) return;
    e.preventDefault();
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
    // a wheel's notches glide, as the page's own would; a trackpad's small steps go as they come
    if (Math.abs(dy) >= 50) {
      const from = target !== null ? target : scrollY;
      target = Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, from + dy));
      scrollTo({ top: target, behavior: "smooth" });
      clearTimeout(settle); settle = setTimeout(() => { target = null; }, 420);
    } else { target = null; scrollBy(0, dy); }
    say(e.clientX, e.clientY);
  }, { passive: false });
  document.addEventListener("pointerdown", (e) => {
    const box = e.pointerType === "mouse" ? scroller(e.target) : null;
    if (box === on) return;
    off();
    if (box && !box.closest(".term-side")) { on = box; box.classList.add("wheel-on"); tipEl?.classList.remove("show"); box.addEventListener("pointerleave", off, { once: true }); }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") off(); });
}
