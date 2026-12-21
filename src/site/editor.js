// The SPARQL editor (markup from ./sqhtml.js): a textarea over its own text, coloured as you type, with line numbers.
// The prefixes are folded above it and added to the question when it is sent, all but those the question declares
// itself; an error from ontosys is pointed at its line and column. editor(root, { onRun, onEdit }) gives
// { body, set(body), full(), error(message), clear() }.
import "./editor.css";
import { sparqlCode } from "./highlight.js";

const DECL = /^\s*PREFIX\s+([\w-]*):/gim;

export function editor(root, { onRun, onEdit } = {}) {
  const ta = root.querySelector(".sq-ta");
  const hl = root.querySelector(".sq-hl code");
  const hlPre = root.querySelector(".sq-hl");
  const gut = root.querySelector(".sq-gut");
  const bad = root.querySelector(".sq-bad");
  const err = root.querySelector(".sq-err");
  const pfxBtn = root.querySelector(".sq-pfx");
  const pfxPre = root.querySelector(".sq-prefixes");
  const copy = root.querySelector(".sq-copy");
  const run = root.querySelector(".sq-run");
  const mac = /mac|iphone|ipad/i.test(navigator.userAgentData?.platform || navigator.platform || "");
  const kbd = run?.querySelector("kbd");
  if (kbd && !mac) kbd.textContent = "Ctrl ↵";
  const prefixes = pfxPre.textContent.split("\n").filter((l) => l.trim());
  let badLine = 0;
  ta.rows = 1; // the markup's rows hold the space before this runs; from here the height follows the text

  function paint() {
    const v = ta.value;
    hl.innerHTML = sparqlCode(v) + (v.endsWith("\n") || !v ? "\n " : "");
    const n = Math.max(1, v.split("\n").length);
    gut.textContent = Array.from({ length: n }, (_, i) => i + 1).join("\n");
    fitHeight();
    markGutter();
  }
  function fitHeight() {
    ta.style.height = "auto";
    ta.style.height = `${ta.scrollHeight + 2}px`;
    sync();
  }
  function sync() {
    hlPre.scrollLeft = ta.scrollLeft;
    hlPre.scrollTop = ta.scrollTop;
    gut.scrollTop = ta.scrollTop;
    if (badLine) place();
  }
  function markGutter() {
    if (!badLine) { gut.innerHTML = gut.textContent; return; }
    const lines = gut.textContent.split("\n");
    gut.innerHTML = lines.map((l, i) => (i + 1 === badLine ? `<b>${l}</b>` : l)).join("\n");
  }
  // the line and column ontosys named, drawn under the text
  let badCol = 1;
  function place() {
    const cs = getComputedStyle(ta);
    const lh = parseFloat(cs.lineHeight) || 20;
    const top = parseFloat(cs.paddingTop) + (badLine - 1) * lh - ta.scrollTop;
    const ch = charWidth(cs);
    bad.style.top = `${top}px`;
    bad.style.height = `${lh}px`;
    bad.style.left = `${parseFloat(cs.paddingLeft) + (badCol - 1) * ch - ta.scrollLeft}px`;
  }
  let chW = 0;
  function charWidth(cs) {
    if (chW) return chW;
    const c = document.createElement("canvas").getContext("2d");
    c.font = `${cs.fontSize} ${cs.fontFamily}`;
    chW = c.measureText("0000000000").width / 10 || 8;
    return chW;
  }

  // the question as sent: the prefixes it does not declare itself, then the question
  function full() {
    const own = new Set([...ta.value.matchAll(DECL)].map((m) => m[1]));
    const add = prefixes.filter((l) => { const m = /PREFIX\s+([\w-]*):/i.exec(l); return m && !own.has(m[1]); });
    return { text: (add.length ? add.join("\n") + "\n" : "") + ta.value, offset: add.length };
  }
  function clear() {
    badLine = 0;
    bad.hidden = true;
    err.hidden = true;
    root.classList.remove("sq-failed");
    markGutter();
  }
  // "syntax: error at 5:26: expected one of …" names a line of the question as sent
  function error(message, offset = full().offset) {
    clear();
    root.classList.add("sq-failed");
    const m = /error at (\d+):(\d+):\s*([\s\S]*)$/.exec(message);
    let text = message.replace(/^syntax:\s*/, "");
    if (m) {
      const line = Number(m[1]) - offset, col = Number(m[2]);
      let why = m[3].replace(/\s+/g, " ").trim();
      if (/Prefix not found/.test(why)) {
        const named = /([A-Za-z][\w.-]*)?:[\w.-]*$/.exec((ta.value.split("\n")[line - 1] || "").slice(0, col - 1));
        const declared = prefixes.map((l) => /PREFIX\s+([\w-]*:)/i.exec(l)?.[1]).filter(Boolean).join(" ");
        why = named ? `${named[1] || ""}: is not a declared prefix. Only ${declared} are declared for you, and any other needs a PREFIX line of its own.`
          : `a prefix the question does not declare (declared for you: ${declared})`;
      }
      else {
        const list = /^expected one of (.*)$/.exec(why);
        if (list) {
          const items = list[1].split(/,\s*(?![^[]*\])/);
          why = `ontosys expected ${items.length > 1 ? "one of " : ""}${items.slice(0, 10).join(", ")}${items.length > 10 ? `, or ${items.length - 10} more` : ""}`;
        }
      }
      if (line >= 1) {
        badLine = line; badCol = col;
        bad.hidden = false;
        place();
        markGutter();
        text = `Line ${line}, column ${col}: ${why}`;
      } else text = `In the prefixes: ${why}`;
    }
    err.textContent = text;
    err.hidden = false;
  }

  ta.addEventListener("input", () => { clear(); paint(); onEdit?.(); });
  ta.addEventListener("scroll", sync);
  ta.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); onRun?.(); }
  });
  run?.addEventListener("click", () => onRun?.());
  pfxBtn.addEventListener("click", () => {
    const open = pfxBtn.getAttribute("aria-expanded") !== "true";
    pfxBtn.setAttribute("aria-expanded", String(open));
    pfxPre.hidden = !open;
  });
  copy.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(full().text); copy.textContent = "Copied"; }
    catch { copy.textContent = "Select and copy"; }
    setTimeout(() => { copy.textContent = "Copy"; }, 1600);
  });
  let width = 0;
  new ResizeObserver(([e]) => {
    const w = Math.round(e.contentRect.width);
    if (w === width) return;
    width = w; chW = 0;
    requestAnimationFrame(fitHeight);
  }).observe(root);
  paint();

  return {
    get body() { return ta.value; },
    set(body) { ta.value = body; ta.scrollLeft = 0; clear(); paint(); },
    full,
    error,
    clear,
    busy(on) { if (run) run.disabled = on; root.classList.toggle("sq-busy", on); },
  };
}
