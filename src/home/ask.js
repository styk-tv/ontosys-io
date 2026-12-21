// "Ask it, in your browser": three questions over the shop build, answered in the Worker and drawn by the shape of
// the answer. They take turns by themselves while the section is in view, a line under the card counting down,
// until the visitor chooses one or edits it; an unchanged question is checked against the answer of build time.
import { os } from "../os/client.js";
import { editor } from "../site/editor.js";
import { panel } from "../os/panel.js";
import { reducedMotion } from "../site/scene.js";
import data from "../data/gen/home.json";

const box = document.getElementById("ask-box");
if (box) mount(box);

function mount(box) {
  const tabs = [...box.querySelectorAll("[data-q]")];
  const said = document.getElementById("ask-said");
  const Q = Object.fromEntries(data.questions.map((q) => [q.id, q]));
  const DWELL = 8000;
  let cur = data.questions[0].id, auto = !reducedMotion(), timer = null, seen = false, asked = false;
  const ed = editor(document.getElementById("ask-ed"), { onRun: () => { stop(); go(); }, onEdit: stop });
  const pn = panel({ seg: document.getElementById("ask-views"), fig: document.getElementById("ask-fig"), chips: document.getElementById("ask-chips") });

  function choose(id) {
    cur = id;
    for (const t of tabs) { const on = t.dataset.q === id; t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1; }
    ed.set(Q[id].body);
  }
  async function go() {
    asked = true;
    ed.busy(true);
    said.textContent = "asking…";
    const { text, offset } = ed.full();
    try {
      const r = await os.ask("shop", text, { limit: 500 });
      const same = text === Q[cur]?.sparql ? JSON.stringify(r.answer) === JSON.stringify(Q[cur].answer) : null;
      pn.show(r.answer, { ms: r.ms, loadMs: r.loadMs, memory: r.memory, same });
      said.textContent = "answered here, in a Worker";
    } catch (e) {
      ed.error(e.message, offset);
      pn.fail("ontosys refused the question: the editor above says where, and why.");
      said.textContent = "refused";
    } finally {
      ed.busy(false);
    }
  }
  // the turns: a line under the card shows how long until the next
  function countdown() {
    for (const t of tabs) t.classList.remove("timing");
    if (!auto || !seen) return;
    const t = tabs.find((x) => x.dataset.q === cur);
    void t.offsetWidth;
    t.classList.add("timing");
  }
  function stop() { auto = false; clearTimeout(timer); countdown(); box.classList.add("chosen"); }
  function next() {
    if (!auto || !seen) return;
    const i = data.questions.findIndex((q) => q.id === cur);
    choose(data.questions[(i + 1) % data.questions.length].id);
    go().then(() => { if (auto && seen) { countdown(); timer = setTimeout(next, DWELL); } });
  }
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => { stop(); choose(t.dataset.q); go(); });
    t.addEventListener("keydown", (e) => {
      const j = e.key === "ArrowRight" || e.key === "ArrowDown" ? i + 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? i - 1 : null;
      if (j == null) return;
      e.preventDefault();
      const to = tabs[(j + tabs.length) % tabs.length];
      to.focus();
      stop(); choose(to.dataset.q); go();
    });
  });
  choose(cur);
  new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    clearTimeout(timer);
    if (seen && !asked) go().then(() => { if (auto && seen) { countdown(); timer = setTimeout(next, DWELL); } });
    else if (seen && auto) { countdown(); timer = setTimeout(next, DWELL); }
    else countdown();
  }, { threshold: 0.25 }).observe(box);
}
