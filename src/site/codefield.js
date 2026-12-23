// A code field (the .sq markup of ./editor.css): a textarea over its own text, coloured as you type by the `colour`
// it is given, with line numbers. Lines that are not in `base` are marked, in the gutter and behind the text, so an
// edit shows as what it changed. codefield(root, { colour, base, onRun, onEdit }) gives { value, set(text), changed() }.
import "./editor.css";

// the lines of `now` that a longest common run of lines with `was` leaves out: what an edit added or changed
function added(was, now) {
  const n = was.length, m = now.length;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = was[i] === now[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = new Set();
  let i = 0, j = 0;
  while (j < m) {
    if (i < n && was[i] === now[j]) { i++; j++; }
    else if (i < n && L[i + 1][j] >= L[i][j + 1]) i++;
    else out.add(j++);
  }
  return out;
}

export function codefield(root, { colour, base = null, onRun, onEdit } = {}) {
  const ta = root.querySelector(".sq-ta");
  const hl = root.querySelector(".sq-hl code");
  const hlPre = root.querySelector(".sq-hl");
  const gut = root.querySelector(".sq-gut");
  const marks = root.querySelector(".sq-marks");
  const kbd = root.querySelector(".sq-run kbd");
  if (kbd && !/mac|iphone|ipad/i.test(navigator.userAgentData?.platform || navigator.platform || "")) kbd.textContent = "Ctrl ↵";
  const baseLines = base == null ? null : base.replace(/\n$/, "").split("\n");
  let news = new Set();
  ta.rows = 1; // the markup's rows hold the space before this runs; from here the height follows the text

  function paint() {
    const v = ta.value;
    hl.innerHTML = colour(v) + (v.endsWith("\n") || !v ? "\n " : "");
    const lines = v.replace(/\n$/, "").split("\n");
    news = baseLines ? added(baseLines, lines) : new Set();
    gut.innerHTML = lines.map((_, i) => (news.has(i) ? `<i>+${i + 1}</i>` : i + 1)).join("\n");
    if (marks) marks.innerHTML = lines.map((_, i) => `<i${news.has(i) ? ' class="on"' : ""}></i>`).join("");
    ta.style.height = "auto";
    ta.style.height = `${ta.scrollHeight + 2}px`;
    sync();
  }
  function sync() {
    hlPre.scrollLeft = ta.scrollLeft; hlPre.scrollTop = ta.scrollTop;
    gut.scrollTop = ta.scrollTop;
    if (marks) marks.scrollTop = ta.scrollTop;
  }
  ta.addEventListener("input", () => { paint(); onEdit?.(); });
  ta.addEventListener("scroll", sync);
  ta.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); onRun?.(); }
  });
  let width = 0;
  new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (w !== width) { width = w; requestAnimationFrame(paint); } }).observe(root);
  paint();
  return {
    get value() { return ta.value; },
    set(text) { ta.value = text; paint(); },
    changed: () => news.size,
  };
}
