// A figure that plays by itself: a list of steps, each drawing onto the same SVG, with a caption. It starts when it
// comes into view and stops when it leaves; it can be paused, stepped and replayed; with prefers-reduced-motion it does
// not play, and opens on its last step with every step a click away.
//
//   scene(host, { steps: [{ cap, at(state) }], dwell: 2600, loop: true, onReset(state) })
//
// `at` draws the figure as it is at that step, from scratch or from the previous one (`state.prev`): a step must be
// drawable on its own, so the step buttons can jump anywhere.
const reduce = matchMedia("(prefers-reduced-motion: reduce)");

export function scene(host, { steps, dwell = 2800, loop = true, onReset, title }) {
  const bar = document.createElement("div");
  bar.className = "scene-bar";
  const play = button("Pause", "Pause or play");
  const prev = button("‹", "Back a step");
  const next = button("›", "On a step");
  const again = button("↺", "From the start");
  const track = document.createElement("div");
  track.className = "scene-steps";
  const dots = steps.map((s, i) => { const d = document.createElement("i"); d.title = `Step ${i + 1}`; d.addEventListener("click", () => { stop(); go(i); }); track.appendChild(d); return d; });
  bar.append(play, prev, next, track, again);
  const cap = document.createElement("div");
  cap.className = "scene-cap";
  cap.setAttribute("aria-live", "polite");
  host.append(bar, cap);
  if (title) { const t = document.createElement("div"); t.className = "scene-title"; t.textContent = title; host.appendChild(t); }

  const state = { i: -1, prev: -1, host };
  let timer = null, playing = false, visible = false, userPaused = false;
  function go(i) {
    if (i < 0 || i >= steps.length) return;
    state.prev = state.i;
    if (i <= state.i && onReset) onReset(state);
    const from = i <= state.i ? 0 : state.i + 1;
    // every step up to i is drawn, so a jump forward lands in the same figure as playing through
    for (let k = from; k <= i; k++) { state.i = k; state.fast = k < i; steps[k].at(state); }
    state.fast = false;
    dots.forEach((d, k) => d.classList.toggle("on", k <= i));
    cap.innerHTML = steps[i].cap;
  }
  function tick() {
    if (!playing) return;
    if (state.i + 1 < steps.length) go(state.i + 1);
    else if (loop) go(0);
    else { pause(); return; }
    timer = setTimeout(tick, steps[state.i].dwell || dwell);
  }
  function start() { if (playing || reduce.matches) return; playing = true; play.textContent = "Pause"; play.setAttribute("aria-pressed", "false"); clearTimeout(timer); timer = setTimeout(tick, state.i < 0 ? 200 : (steps[state.i]?.dwell || dwell) / 2); }
  function pause() { playing = false; clearTimeout(timer); play.textContent = "Play"; play.setAttribute("aria-pressed", "true"); }
  function stop() { userPaused = true; pause(); }
  play.addEventListener("click", () => { if (playing) stop(); else { userPaused = false; if (state.i >= steps.length - 1 && !loop) go(0); start(); } });
  prev.addEventListener("click", () => { stop(); go(Math.max(0, state.i - 1)); });
  next.addEventListener("click", () => { stop(); go(Math.min(steps.length - 1, state.i + 1)); });
  again.addEventListener("click", () => { go(0); userPaused = false; start(); });

  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !userPaused) { if (state.i < 0) go(0); start(); } else if (!visible) pause();
  }, { threshold: 0.35 });
  io.observe(host);
  if (reduce.matches) { go(steps.length - 1); pause(); }
  else { pause(); play.textContent = "Play"; }
  return { go, start, pause, state, get playing() { return playing; } };
}

function button(text, label) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = text;
  b.setAttribute("aria-label", label);
  b.title = label;
  return b;
}

// run `fn` once when `node` first comes into view
export function whenSeen(node, fn, threshold = 0.2) {
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); fn(); } }, { threshold });
  io.observe(node);
}

// a loop that runs only while `node` is in view, at most every `ms`
export function whileSeen(node, fn, ms = 1000) {
  let t = null;
  const io = new IntersectionObserver(([e]) => {
    clearInterval(t);
    if (e.isIntersecting && !reduce.matches) { fn(); t = setInterval(fn, ms); }
  }, { threshold: 0.2 });
  io.observe(node);
}
export const reducedMotion = () => reduce.matches;
