// The field behind the home page's first screen: simple shapes that drift, slowly turn from one shape into another,
// and link to their neighbours with lines that grow, bend and let go; a few growth classes float among them, and the
// pointer joins in as one more node. It is decoration, drawn on one canvas: aria-hidden, under everything, fainter
// behind the text than in the space to its right. It sleeps when the hero is out of view or the tab is hidden, and
// under prefers-reduced-motion it draws one still frame.
import { K, SHAPES } from "../site/shapes.js";

const reduce = matchMedia("(prefers-reduced-motion: reduce)");

const TAU = Math.PI * 2;
const GLYPHS = ["O(1)", "O(n)", "O(n²)", "O(log n)", "λ", "∑", "∂", "f(x)", "→", "≡", "∀", "n·m"];

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];

export function field(hero) {
  const box = document.createElement("div");
  box.className = "hero-field";
  box.setAttribute("aria-hidden", "true");
  const canvas = document.createElement("canvas");
  box.appendChild(canvas);
  hero.prepend(box);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let W = 0, H = 0, dpr = 1, nodes = [], glyphs = [], links = new Map(), pulses = [], colors = {}, D = 150;
  let running = false, raf = 0, last = 0, t = 0, seen = true, nextPulse = 2;
  const pointer = { x: 0, y: 0, on: false };

  function readColors() {
    const s = getComputedStyle(document.documentElement);
    const v = (n) => s.getPropertyValue(n).trim();
    colors = { node: [v("--accent"), v("--accent"), v("--accent"), v("--hot"), v("--g-ONLogN"), v("--edge")], edge: v("--edge"), ink: v("--ink2"), dark: document.documentElement.dataset.theme === "dark",
      glyph: { "O(1)": v("--g-O1"), "O(n)": v("--g-ON"), "O(n²)": v("--g-ON2"), "O(log n)": v("--g-OLogN") } };
  }

  // the field is as wide as the window and as tall as the hero, whatever the page's margins
  function size() {
    const r = hero.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    box.style.left = `${-r.left}px`;
    box.style.width = `${vw}px`;
    const w = vw, h = Math.max(1, Math.round(r.height));
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    if (W && H) for (const n of [...nodes, ...glyphs]) { n.x *= w / W; n.y *= h / H; }
    W = w; H = h;
    D = Math.max(110, Math.min(200, Math.min(W, H) * 0.24));
    populate();
  }

  // how strongly anything shows at (x, y): faint behind the text, full in the space to its right, gone at the bottom
  function weight(x, y) {
    const wide = W > 820;
    const wx = wide ? 0.26 + 0.74 * smooth(W * 0.42, W * 0.8, x) : 0.42;
    const wy = smooth(-20, H * 0.12, y) * (1 - smooth(H * 0.7, H * 0.98, y));
    return wx * wy;
  }

  function node(x, y) {
    const z = rnd(0.45, 1);
    const shape = Math.floor(Math.random() * SHAPES.length);
    return { x, y, z, r: rnd(5, 15) * z, a: rnd(0, TAU), spin: rnd(-0.12, 0.12), dir: rnd(0, TAU), speed: rnd(5, 14) * z,
      from: shape, to: shape, m: 1, next: rnd(3, 14), ci: Math.floor(Math.random() * 6), fill: Math.random() < 0.3 };
  }
  function glyph(x, y) {
    const text = pick(GLYPHS);
    return { x, y, z: rnd(0.5, 1), text, dir: rnd(0, TAU), speed: rnd(3, 8), life: rnd(0, 1), span: rnd(14, 26), size: rnd(12, 19) };
  }
  function populate() {
    const want = Math.round(Math.max(14, Math.min(56, (W * H) / 24000)));
    const wantG = Math.round(Math.max(4, Math.min(11, want / 5)));
    // more of them where they show: the right-hand side gets most of the new ones
    const place = () => { const x = W > 820 && Math.random() < 0.7 ? rnd(W * 0.45, W) : rnd(0, W); return [x, rnd(0, H * 0.95)]; };
    while (nodes.length < want) nodes.push(node(...place()));
    nodes.length = want;
    while (glyphs.length < wantG) glyphs.push(glyph(...place()));
    glyphs.length = wantG;
    for (const [key, l] of links) if (l.j >= nodes.length) links.delete(key);
  }

  function wrap(n, m) {
    if (n.x < -m) n.x = W + m; else if (n.x > W + m) n.x = -m;
    if (n.y < -m) n.y = H + m; else if (n.y > H + m) n.y = -m;
  }

  function step(dt) {
    t += dt;
    for (const n of nodes) {
      n.dir += Math.sin(t * 0.21 + n.z * 9 + n.r) * 0.25 * dt; // a slow wander, never a straight line
      let vx = Math.cos(n.dir) * n.speed, vy = Math.sin(n.dir) * n.speed;
      if (pointer.on) { // the pointer pulls its neighbours in, gently
        const dx = pointer.x - n.x, dy = pointer.y - n.y, d = Math.hypot(dx, dy);
        if (d < D * 1.3 && d > 30) { vx += (dx / d) * 10 * n.z; vy += (dy / d) * 10 * n.z; }
      }
      n.x += vx * dt; n.y += vy * dt; n.a += n.spin * dt;
      wrap(n, 40);
      n.next -= dt;
      if (n.m < 1) n.m = Math.min(1, n.m + dt / 3.6);
      else if (n.next <= 0) { n.from = n.to; n.to = (n.to + 1 + Math.floor(Math.random() * (SHAPES.length - 1))) % SHAPES.length; n.m = 0; n.next = rnd(7, 16); }
    }
    for (const g of glyphs) {
      g.x += Math.cos(g.dir) * g.speed * dt; g.y += Math.sin(g.dir) * g.speed * dt * 0.5; wrap(g, 60);
      g.life += dt / g.span;
      if (g.life >= 1) { Object.assign(g, glyph(rnd(W * (W > 820 ? 0.4 : 0), W), rnd(0, H * 0.9)), { life: 0 }); }
    }
    // a link grows toward a near neighbour and lets go when they drift apart
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y), key = i * 1000 + j;
        const near = d < D && Math.abs(a.z - b.z) < 0.35;
        let l = links.get(key);
        if (!l && near) links.set(key, (l = { i, j, s: 0, bend: rnd(-0.22, 0.22), ph: rnd(0, TAU) }));
        if (!l) continue;
        l.s = Math.max(0, Math.min(1, l.s + (near ? dt / 2.4 : -dt / 1.6)));
        l.d = d;
        if (l.s === 0 && !near) links.delete(key);
      }
    }
    // now and then something travels along a link, as a call would
    nextPulse -= dt;
    if (nextPulse <= 0) {
      nextPulse = rnd(0.8, 2.2);
      const full = [...links.values()].filter((l) => l.s > 0.95);
      if (full.length) { const l = pick(full); pulses.push({ l, p: 0, back: Math.random() < 0.5 }); }
    }
    for (const p of pulses) p.p += dt / 1.8;
    pulses = pulses.filter((p) => p.p < 1 && links.has(p.l.i * 1000 + p.l.j));
  }

  // the point at u along the bent line from a to b, and the line's control point
  function bent(a, b, l) {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y;
    const k = l.bend * Math.sin(t * 0.35 + l.ph);
    return { cx: mx - dy * k, cy: my + dx * k };
  }
  const qpt = (a, c, b, u) => ({ x: (1 - u) ** 2 * a.x + 2 * (1 - u) * u * c.cx + u * u * b.x, y: (1 - u) ** 2 * a.y + 2 * (1 - u) * u * c.cy + u * u * b.y });

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const base = colors.dark ? 0.62 : 0.5;
    ctx.lineCap = "round"; ctx.lineJoin = "round";

    // links, grown as far as their strength, bending a little as they breathe
    ctx.strokeStyle = colors.edge;
    for (const l of links.values()) {
      const a = nodes[l.i], b = nodes[l.j];
      if (!a || !b) continue;
      const g = ease(l.s);
      const w = weight((a.x + b.x) / 2, (a.y + b.y) / 2) * (1 - Math.min(1, l.d / (D * 1.05))) ** 0.8;
      if (w * g < 0.01) continue;
      const c = bent(a, b, l);
      // the part of the curve from a to u: its control point is a's way toward c, by u
      const end = qpt(a, c, b, g);
      ctx.globalAlpha = base * 0.7 * w;
      ctx.lineWidth = 0.6 + 0.7 * Math.min(a.z, b.z);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(a.x + (c.cx - a.x) * g, a.y + (c.cy - a.y) * g, end.x, end.y);
      ctx.stroke();
    }
    if (pointer.on) {
      for (const n of nodes) {
        const d = Math.hypot(n.x - pointer.x, n.y - pointer.y);
        if (d > D * 1.2) continue;
        ctx.globalAlpha = base * 0.55 * (1 - d / (D * 1.2)) * Math.max(0.5, weight(n.x, n.y));
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(pointer.x, pointer.y); ctx.lineTo(n.x, n.y); ctx.stroke();
      }
    }
    // what travels along them
    for (const p of pulses) {
      const a = nodes[p.l.i], b = nodes[p.l.j];
      if (!a || !b) continue;
      const u = p.back ? 1 - p.p : p.p, c = bent(a, b, p.l), q = qpt(a, c, b, u);
      ctx.globalAlpha = base * 1.3 * weight(q.x, q.y) * Math.sin(Math.PI * p.p);
      ctx.fillStyle = colors.edge;
      ctx.beginPath(); ctx.arc(q.x, q.y, 2.2, 0, TAU); ctx.fill();
    }
    // the shapes, each part of the way from one outline to the next
    for (const n of nodes) {
      const w = weight(n.x, n.y) * (0.55 + 0.45 * n.z);
      if (w < 0.01) continue;
      const A = SHAPES[n.from], B = SHAPES[n.to], m = ease(n.m), cos = Math.cos(n.a), sin = Math.sin(n.a);
      ctx.beginPath();
      for (let k = 0; k < K; k++) {
        const px = (A[k][0] + (B[k][0] - A[k][0]) * m) * n.r, py = (A[k][1] + (B[k][1] - A[k][1]) * m) * n.r;
        const x = n.x + px * cos - py * sin, y = n.y + px * sin + py * cos;
        if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = ctx.fillStyle = colors.node[n.ci];
      if (n.fill) { ctx.globalAlpha = base * 0.16 * w; ctx.fill(); }
      ctx.globalAlpha = base * 1.15 * w;
      ctx.lineWidth = 0.9 + 0.6 * n.z;
      ctx.stroke();
    }
    // and the growth classes, fading in and out where they float
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const g of glyphs) {
      const w = weight(g.x, g.y) * Math.sin(Math.PI * Math.min(1, g.life));
      if (w < 0.01) continue;
      ctx.font = `500 ${Math.round(g.size * g.z)}px "Space Grotesk", system-ui, sans-serif`;
      ctx.fillStyle = colors.glyph[g.text] || colors.ink;
      ctx.globalAlpha = base * 0.42 * w;
      ctx.fillText(g.text, g.x, g.y);
    }
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    raf = 0;
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    // a slow field needs no more than about thirty frames a second
    if (now - last >= 32) { last = now; step(dt); draw(); }
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (running || reduce.matches || !seen || document.hidden) return;
    running = true; last = performance.now(); raf = requestAnimationFrame(frame);
  }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
  // a still frame: let it settle for a while first, so the links have formed
  function still() { for (let i = 0; i < 240; i++) step(1 / 30); draw(); }

  readColors();
  size();
  if (reduce.matches) still(); else { for (let i = 0; i < 90; i++) step(1 / 30); draw(); }

  new ResizeObserver(() => { size(); if (!running) draw(); }).observe(hero);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) start(); else stop(); }).observe(hero);
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  reduce.addEventListener("change", () => { if (reduce.matches) { stop(); still(); } else start(); });
  new MutationObserver(() => { readColors(); if (!running) draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  hero.addEventListener("pointermove", (e) => { const r = canvas.getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; pointer.on = e.pointerType === "mouse"; });
  hero.addEventListener("pointerleave", () => { pointer.on = false; });
  start();
}
