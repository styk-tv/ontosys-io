// Where the bytes go, drawn and kept to date: from this site (or your disk) into this tab, where a Web Worker runs
// ontosys's WebAssembly, loads the build once into a store and asks it, to the answer. Each stage says what it took
// for the last question, or that it was held from before; a dot runs the length of it when an answer comes back.
import { el, svg, clear, fit } from "../site/svg.js";
import { reducedMotion } from "../site/scene.js";

const IC = {
  site: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18",
  disk: "M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2h8.5A1.5 1.5 0 0 1 21 9.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z",
  fetch: "M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14",
  build: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9",
  store: "M5 6c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3zM5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3",
  ask: "M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M15.5 15.5L20 20",
  answer: "M4 20V11M10 20V5M16 20v-8M3 20h18",
};
const ms = (n) => (n == null ? null : n < 1 ? "<1 ms" : `${Math.round(n).toLocaleString("en-GB")} ms`);

export function pipe(host) {
  const st = { own: false, from: "3 files", fetchMs: null, fetchHeld: false, storeMs: null, storeHeld: false, askMs: null, rows: null, version: null, wasmMs: null, busy: false };
  let width = 0, s = null, track = null;

  function draw() {
    const W = Math.max(320, Math.min(1200, Math.round(host.clientWidth || 900)));
    const compact = W < 640;
    const r = compact ? 15 : 21, pad = compact ? 36 : 64, y = compact ? 44 : 50, H = compact ? 146 : 158;
    clear(host);
    s = svg(W, H, "Where the bytes go: from this site, or your disk, into this tab's Web Worker, and nowhere else", host);
    s.classList.add("qp");
    if (compact) s.classList.add("qp-sm");
    const xs = [0, 1, 2, 3, 4].map((i) => pad + (i * (W - 2 * pad)) / 4);
    // this tab, around all but the source
    const fx = xs[1] - (compact ? 22 : 40), fw = W - fx - 4;
    el("rect", { x: fx, y: 4, width: fw, height: H - 8, rx: 14, class: "qp-tab" }, s);
    el("text", { x: fx + 12, y: 20, class: "qp-tabt", text: compact ? "this tab" : "your browser · this tab" }, s);
    el("text", { x: W - 16, y: 20, class: "qp-tabt r", "text-anchor": "end", text: compact ? "sent nowhere" : "nothing in it is sent anywhere" }, s);
    // the engine under the three stages it runs
    const ex = xs[1] - (compact ? 18 : 34), ew = xs[3] - xs[1] + (compact ? 36 : 68), ey = H - (compact ? 30 : 32);
    el("rect", { x: ex, y: ey, width: ew, height: compact ? 20 : 22, rx: 11, class: `qp-eng${st.version ? " on" : ""}` }, s);
    el("text", { x: ex + ew / 2, y: ey + (compact ? 14 : 15), class: "qp-engt", "text-anchor": "middle",
      text: fit(compact ? (st.version ? `ontosys ${st.version}, in a Worker` : "WebAssembly, in a Worker") : st.version ? `ontosys ${st.version}, WebAssembly in a Web Worker${st.wasmMs != null ? `, started in ${ms(st.wasmMs)}` : ""}` : "ontosys's WebAssembly: starts on the first question", Math.floor(ew / 6.4)) }, s);
    for (const i of [1, 2, 3]) el("line", { x1: xs[i], y1: y + r + 34, x2: xs[i], y2: ey, class: "qp-up" }, s);
    // the stages
    const held = compact ? "held" : "held from before";
    const stages = [
      { ic: st.own ? "disk" : "site", t: st.own ? "your disk" : compact ? "the site" : "ontosys.io", sub: compact ? st.from.split(" · ").pop() : st.from, state: "src" },
      { ic: st.own ? "build" : "fetch", t: st.own ? (compact ? "build" : "read, build") : compact ? "fetch" : "fetch, unpack", sub: st.fetchHeld ? held : ms(st.fetchMs), state: st.fetchHeld ? "held" : st.fetchMs != null ? "done" : "" },
      { ic: "store", t: compact ? "load" : "load, once", sub: st.storeHeld ? held : ms(st.storeMs), state: st.storeHeld ? "held" : st.storeMs != null ? "done" : "" },
      { ic: "ask", t: "ask", sub: ms(st.askMs), state: st.askMs != null ? "done" : "" },
      { ic: "answer", t: "answer", sub: st.rows == null ? null : st.rows, state: st.rows != null ? "done" : "" },
    ];
    const mk = `qpa${Math.random().toString(36).slice(2, 7)}`;
    const m = el("marker", { id: mk, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto" }, el("defs", {}, s));
    el("path", { d: "M0,0 L10,5 L0,10 z", class: "qp-head" }, m);
    for (let i = 0; i < 4; i++) el("line", { x1: xs[i] + r + 5, y1: y, x2: xs[i + 1] - r - 6, y2: y, class: `qp-edge${i === 0 ? " in" : ""}`, "marker-end": `url(#${mk})` }, s);
    track = `M${xs[0]},${y} L${xs[4]},${y}`;
    stages.forEach((g, i) => {
      const n = el("g", { class: `qp-node ${g.state}${st.busy && i > 0 && g.state !== "held" ? " busy" : ""}` }, s);
      el("circle", { cx: xs[i], cy: y, r, class: "qp-c" }, n);
      const k = (r * 1.15) / 24;
      el("path", { d: IC[g.ic], class: "qp-ic", transform: `translate(${(xs[i] - 12 * k).toFixed(1)} ${(y - 12 * k).toFixed(1)}) scale(${k.toFixed(3)})` }, n);
      el("text", { x: xs[i], y: y + r + 17, class: "qp-t", "text-anchor": "middle", text: g.t }, n);
      if (g.sub) el("text", { x: xs[i], y: y + r + 31, class: "qp-s", "text-anchor": "middle", text: fit(g.sub, compact ? 14 : 24) }, n);
    });
  }
  function pulse() {
    if (reducedMotion() || !s || !track) return;
    const dot = el("circle", { r: 4, class: "qp-dot" }, s);
    const am = el("animateMotion", { dur: "1.1s", begin: "indefinite", fill: "freeze", path: track }, dot);
    try { am.beginElement(); } catch {}
    setTimeout(() => dot.remove(), 1300);
  }
  new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (w !== width) { width = w; draw(); } }).observe(host);

  return {
    set(patch) { Object.assign(st, patch); draw(); if (patch.rows != null && !patch.busy) pulse(); },
  };
}
