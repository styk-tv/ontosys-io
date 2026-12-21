// A term's page: its query, run in this browser by ontosys's WebAssembly in a Worker, over the build the visitor
// picks. Nothing loads until the button is pressed.
import { os } from "../os/client.js";
import { renderAnswer } from "../os/answer.js";

const run = document.getElementById("t-run");
if (run) {
  const sel = document.getElementById("t-build");
  const q = document.getElementById("t-q");
  const host = document.getElementById("t-answer");
  run.addEventListener("click", async () => {
    const name = sel.options[sel.selectedIndex].text.replace(/\s*\(.*$/, "");
    run.disabled = true;
    host.innerHTML = `<p class="empty">Asking the build ${sel.value} (${name})…</p>`;
    try {
      const r = await os.ask(sel.value, q.textContent, { limit: 50 });
      renderAnswer(host, r.answer, { ms: r.ms, memory: r.memory, note: `build ${sel.value}` });
    } catch (e) {
      const p = document.createElement("p");
      p.className = "err";
      p.textContent = e.message;
      host.replaceChildren(p);
    } finally {
      run.disabled = false;
    }
  });
}
