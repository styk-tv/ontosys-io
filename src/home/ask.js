// "Ask it, in your browser": three questions over the shop build, answered in the Worker. They take turns by themselves
// while the section is in view, until the visitor chooses one or edits it.
import { os } from "../os/client.js";
import { renderAnswer } from "../os/answer.js";
import { whenSeen, reducedMotion } from "../site/scene.js";
import data from "../data/gen/home.json";

const box = document.getElementById("ask-box");
if (box) mount(box);

function mount(box) {
  const ta = document.getElementById("ask-sparql");
  const run = document.getElementById("ask-run");
  const said = document.getElementById("ask-said");
  const out = document.getElementById("ask-answer");
  const tabs = [...box.querySelectorAll("[data-q]")];
  const Q = Object.fromEntries(data.questions.map((q) => [q.id, q]));
  let cur = data.questions[0].id, auto = !reducedMotion(), timer = null, seen = false;

  const choose = (id) => {
    cur = id;
    for (const t of tabs) t.setAttribute("aria-pressed", String(t.dataset.q === id));
    ta.value = Q[id].sparql;
  };
  async function go() {
    run.disabled = true;
    said.textContent = "asking…";
    try {
      const r = await os.ask("shop", ta.value, { limit: 500 });
      const same = ta.value === Q[cur]?.sparql ? JSON.stringify(r.answer) === JSON.stringify(Q[cur].answer) : null;
      renderAnswer(out, r.answer, { ms: r.ms, memory: r.memory, note: same === true ? "the same bytes as when this site was built" : same === false ? "different from when this site was built" : null });
      said.textContent = `answered in ${r.ms < 1 ? "<1" : Math.round(r.ms)} ms, in a Worker`;
    } catch (e) {
      out.innerHTML = `<p class="err"></p>`;
      out.firstChild.textContent = e.message;
      said.textContent = "ontosys refused it: the message says why";
    } finally {
      run.disabled = false;
    }
  }
  const stopAuto = () => { auto = false; clearTimeout(timer); };
  const next = () => {
    if (!auto || !seen) return;
    const i = data.questions.findIndex((q) => q.id === cur);
    choose(data.questions[(i + 1) % data.questions.length].id);
    go().then(() => { timer = setTimeout(next, 7000); });
  };
  tabs.forEach((t) => t.addEventListener("click", () => { stopAuto(); choose(t.dataset.q); go(); }));
  run.addEventListener("click", () => { stopAuto(); go(); });
  ta.addEventListener("input", stopAuto);
  ta.addEventListener("keydown", (e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); stopAuto(); go(); } });
  choose(cur);
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && auto) { clearTimeout(timer); timer = setTimeout(next, 7000); } else clearTimeout(timer); }, { threshold: 0.3 });
  io.observe(box);
  whenSeen(box, () => go());
}
