// Where an answer is shown, on the home page and the query page alike: the drawings that fit it, the table, and (on
// the query page) the JSON, as tabs; under it, what it took. A choice of tab is kept for the next answer when it fits.
import { views, drawView } from "./drawn.js";
import { renderAnswer } from "./answer.js";

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const ms = (n) => (n < 1 ? "<1" : Math.round(n).toLocaleString("en-GB"));

export function panel({ seg, fig, chips, json = false }) {
  let answer = null, pref = null, current = null;

  function tabs(list) {
    seg.innerHTML = list.map((v) => `<button type="button" role="tab" data-v="${v.id}" aria-selected="${v.id === current}">${esc(v.label)}</button>`).join("");
  }
  function render() {
    if (!answer) return;
    const list = [...views(answer), { id: "table", label: "Table" }, ...(json ? [{ id: "json", label: "JSON" }] : [])];
    current = list.find((v) => v.id === pref)?.id || list[0].id;
    tabs(list);
    fig.classList.toggle("is-table", current === "table" || current === "json");
    if (current === "table") {
      fig.innerHTML = `<div class="answer"></div>`;
      renderAnswer(fig.firstChild, answer, { compact: true });
    } else if (current === "json") {
      fig.innerHTML = `<pre class="pn-json"></pre>`;
      fig.firstChild.textContent = JSON.stringify(answer, null, 1).slice(0, 200000);
    } else drawView(fig, answer, current);
  }
  seg.addEventListener("click", (e) => {
    const b = e.target.closest("[data-v]");
    if (!b) return;
    pref = b.dataset.v;
    render();
  });
  seg.addEventListener("keydown", (e) => {
    const all = [...seg.querySelectorAll("[data-v]")];
    const i = all.findIndex((b) => b.dataset.v === current);
    const j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : -9;
    if (j === -9 || !all.length) return;
    e.preventDefault();
    pref = all[(j + all.length) % all.length].dataset.v;
    render();
    seg.querySelector(`[data-v="${pref}"]`)?.focus();
  });

  return {
    get answer() { return answer; },
    get view() { return current; },
    show(a, info = {}) {
      answer = a;
      render();
      const rows = a.kind === "ask" ? null : a.rows.length;
      chips.innerHTML = [
        rows == null ? `<span class="pn-chip on">${a.boolean ? "yes" : "no"}</span>` : `<span class="pn-chip on"><b>${rows.toLocaleString("en-GB")}</b> row${rows === 1 ? "" : "s"}${a.truncated ? ", capped" : ""}</span>`,
        info.ms != null ? `<span class="pn-chip"><b>${ms(info.ms)} ms</b> to answer</span>` : "",
        info.loadMs != null ? `<span class="pn-chip">loaded once, in ${ms(info.loadMs)} ms</span>` : "",
        info.memory != null ? `<span class="pn-chip">${(info.memory / 1048576).toFixed(1)} MiB of WebAssembly memory</span>` : "",
        info.same === true ? `<span class="pn-chip ok" title="The answer your browser gave, compared byte for byte with the one ontosys gave when this site was built">✓ the same bytes as at build time</span>` : "",
        info.same === false ? `<span class="pn-chip no" title="The same question gave other bytes when this site was built">✗ not the bytes of build time</span>` : "",
      ].join("");
    },
    fail(message) {
      answer = null;
      seg.innerHTML = "";
      fig.classList.remove("is-table");
      fig.innerHTML = `<p class="pn-err"></p>`;
      fig.firstChild.textContent = message;
      chips.innerHTML = `<span class="pn-chip no">refused</span>`;
    },
  };
}
