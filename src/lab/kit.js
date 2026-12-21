// What every place of the lab shares: a player (steps that play by themselves while the figure is in view, a frame loop
// for what flows, and a hold for when the visitor takes a control), a live check (one question to a build, asked in the
// Worker, with its SPARQL and its time), and small DOM helpers. The look is the site's .scene, .scene-bar and .scene-cap.
import { os, PREFIXES } from "../os/client.js";
import { renderAnswer } from "../os/answer.js";
import { reducedMotion } from "../site/scene.js";

export const $ = (id) => document.getElementById(id);
export const h = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "text") e.textContent = v;
    else if (k === "html") e.innerHTML = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : String(v));
  }
  e.append(...kids.flat().filter((x) => x != null));
  return e;
};
export const escH = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const fmtN = (n) => (Number.isFinite(n) ? Number(n).toLocaleString("en-GB") : "∞");
export const GL = { O1: "O(1)", OLogN: "O(log n)", ON: "O(n)", ONLogN: "O(n log n)", ON2: "O(n²)", ON3: "O(n³)", ONK: "O(nᵏ)", OExp: "O(bⁿ)" };
export const pill = (g) => (g ? `<span class="gc ${g}">${GL[g] || g}</span>` : `<span class="gc none">not stated</span>`);
export const sup = (k) => String(k).split("").map((c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[+c] ?? c).join("");
export const local = (iri) => String(iri || "").replace(/^.*[#/]/, "");

// a figure's width class: the drawing changes layout, not just scale, below this
export function narrow(host) { return (host.clientWidth || innerWidth) < 620; }
// redraw on a width change that crosses the narrow line
export function onLayout(host, fn) {
  let was = narrow(host);
  new ResizeObserver(() => { const now = narrow(host); if (now !== was) { was = now; fn(now); } }).observe(host);
}

// ---- the player ----
//   player(host, { steps: [{ cap, dwell, at(st) }], frame(t, dt), dwell, loop })
// at(st) draws step st.i from scratch (st.fast while catching up). frame(t, dt) runs every animation frame while the
// figure is in view, whether the steps play or not. hold(cap) is the visitor taking a control: the steps stop and stay
// stopped until Play; the frame loop goes on.
export function player(host, { steps, frame, dwell = 3600, loop = true, title, still = "last" }) {
  const reduce = reducedMotion();
  const bar = h("div", { class: "scene-bar" });
  const btn = (text, label, on) => h("button", { type: "button", "aria-label": label, title: label, text, onclick: on });
  const playB = btn("Play", "Play or pause the steps", () => (playing ? hold() : (userHeld = false, st.i >= steps.length - 1 && !loop && go(0), start())));
  const prevB = btn("‹", "Back a step", () => { hold(); go(Math.max(0, st.i - 1)); });
  const nextB = btn("›", "On a step", () => { hold(); go(Math.min(steps.length - 1, st.i + 1)); });
  const againB = btn("↺", "From the start", () => { userHeld = false; go(0); start(); });
  const track = h("div", { class: "scene-steps" });
  let dots = [];
  bar.append(playB, prevB, nextB, track, againB);
  const cap = h("div", { class: "scene-cap", "aria-live": "polite" });
  host.append(bar, cap);
  const t0 = title || host.dataset.title;
  if (t0) host.append(h("div", { class: "scene-title", text: t0 }));

  const st = { i: -1, fast: false, host, setCap: (html) => { cap.innerHTML = html; } };
  let timer = null, playing = false, visible = false, userHeld = false, raf = 0, last = 0;
  function setSteps(list) {
    steps = list;
    track.replaceChildren(...(dots = steps.map((s, i) => h("i", { title: `Step ${i + 1}`, onclick: () => { hold(); go(i); } }))));
    track.hidden = steps.length < 2;
    prevB.hidden = nextB.hidden = steps.length < 2;
  }
  setSteps(steps);
  function go(i) {
    if (i < 0 || i >= steps.length) return;
    const from = i <= st.i ? 0 : st.i + 1;
    for (let k = from; k <= i; k++) { st.i = k; st.fast = k < i; if (k === i || steps[k].cumulative) steps[k].at(st); }
    st.fast = false;
    dots.forEach((d, k) => d.classList.toggle("on", k <= i));
    if (steps[i].cap != null) cap.innerHTML = typeof steps[i].cap === "function" ? steps[i].cap() : steps[i].cap;
  }
  function tick() {
    if (!playing) return;
    if (st.i + 1 < steps.length) go(st.i + 1);
    else if (loop) go(0);
    else { pause(); return; }
    timer = setTimeout(tick, steps[st.i].dwell || dwell);
  }
  function start() {
    if (playing || reduce || steps.length < 1) return;
    playing = true;
    playB.textContent = "Pause";
    playB.setAttribute("aria-pressed", "false");
    clearTimeout(timer);
    timer = setTimeout(tick, st.i < 0 ? 100 : (steps[st.i]?.dwell || dwell));
  }
  function pause() { playing = false; clearTimeout(timer); playB.textContent = "Play"; playB.setAttribute("aria-pressed", "true"); }
  function hold(html) { userHeld = true; pause(); if (html != null) cap.innerHTML = html; }
  const loopFrame = (t) => {
    raf = 0;
    if (!visible || reduce) return;
    const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
    last = t;
    frame(t / 1000, dt);
    raf = requestAnimationFrame(loopFrame);
  };
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) {
      if (st.i < 0 && !userHeld) go(reduce && still !== "first" ? steps.length - 1 : 0);
      if (!userHeld) start();
      if (frame && !raf && !reduce) { last = 0; raf = requestAnimationFrame(loopFrame); }
    } else { pause(); }
  }, { threshold: 0.3 });
  io.observe(host);
  // the caller keeps what this returns before any step draws (a step may use it)
  if (reduce) { pause(); queueMicrotask(() => { if (st.i < 0 && !userHeld) go(still === "first" ? 0 : steps.length - 1); }); }
  else pause();
  return {
    go, hold, start, pause, st, setSteps,
    get playing() { return playing; },
    get held() { return userHeld; },
    get visible() { return visible; },
  };
}

// ---- the live check ----
// One question to a build, asked in the Worker; `judge(answer)` says what the answer proves, as { ok, html }.
const asked = new Map();
export function ask(build, sparql) {
  const key = build + "\n" + sparql;
  if (!asked.has(key)) {
    const p = os.ask(build, PREFIXES + sparql);
    asked.set(key, p);
    p.catch(() => asked.delete(key));
  }
  return asked.get(key);
}
export function liveCheck(host, { build, what }) {
  host.classList.add("lab-check");
  const say = h("p", { class: "lab-said", role: "status" }, h("span", { class: "lab-state", text: "Not asked yet: it asks when this place comes into view." }));
  const det = h("details", { class: "lab-sparql" }, h("summary", { text: "The question your browser asked (SPARQL)" }), h("pre", {}));
  const ansSum = h("summary", { text: "The answer it gave" });
  const ansBox = h("div", { class: "answer lab-answer" });
  const ans = h("details", { class: "lab-sparql", hidden: true }, ansSum, ansBox);
  host.replaceChildren(say, det, ans);
  let seq = 0;
  return {
    async run(sparql, judge, b = build) {
      const n = ++seq;
      det.querySelector("pre").textContent = (PREFIXES + sparql).trim();
      say.className = "lab-said asking";
      say.innerHTML = `<span class="lab-state">Asking the ${escH(b)} build${what ? `, ${escH(what)}` : ""}, in your browser…</span>`;
      try {
        const r = await ask(b, sparql);
        if (n !== seq) return null;
        const rows = r.answer.kind === "ask" ? null : r.answer.rows.length;
        renderAnswer(ansBox, r.answer, { ms: r.ms, memory: r.memory });
        ansSum.textContent = rows == null ? "The answer it gave" : `The answer it gave: ${fmtN(rows)} row${rows === 1 ? "" : "s"}, as a table`;
        ans.hidden = false;
        const j = judge(r.answer) || {};
        say.className = `lab-said ${j.ok === false ? "no" : j.ok ? "ok" : ""}`;
        say.innerHTML = `<span class="lab-state">${j.ok === false ? "✗" : j.ok ? "✓" : "·"} Asked live of the <b>${escH(b)}</b> build: ${rows == null ? (r.answer.boolean ? "yes" : "no") : `${fmtN(rows)} row${rows === 1 ? "" : "s"}`} in ${r.ms < 1 ? "<1" : Math.round(r.ms)} ms.</span> ${j.html || ""}`;
        return r;
      } catch (e) {
        if (n !== seq) return null;
        say.className = "lab-said no";
        say.innerHTML = `<span class="lab-state">Could not ask: ${escH(e.message || "the WebAssembly Worker did not start in this browser")}</span>`;
        return null;
      }
    },
  };
}

// a set of chips, one pressed; returns set(id)
export function chips(host, items, onpick) {
  const bs = items.map(([id, html, title]) => {
    const b = h("button", { type: "button", class: "chip", "data-id": id, html, title, "aria-pressed": "false", onclick: () => { set(id); onpick(id, true); } });
    return b;
  });
  host.replaceChildren(...bs);
  const set = (id) => bs.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.id === String(id))));
  return set;
}

// a range with its <output>
export function range(label, { min, max, step = 1, value, show = String, oninput }) {
  const out = h("output", { text: show(value) });
  const inp = h("input", { type: "range", min, max, step, value, "aria-label": label.replace(/<[^>]+>/g, "") });
  inp.addEventListener("input", () => { out.textContent = show(+inp.value); oninput(+inp.value); });
  const lab = h("label", {}, h("span", { html: label }), inp, out);
  return { el: lab, input: inp, set(v) { inp.value = v; out.textContent = show(v); } };
}

// when a place first comes into view
export function firstSeen(node, fn) {
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); fn(); } }, { threshold: 0.15 });
  io.observe(node);
}

// the tooltip's text for a term of code.ttl
export const codeHref = (id) => `/ns/code/#${id}`;
