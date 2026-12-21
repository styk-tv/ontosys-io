// Squarified treemap (Bruls, Huizing & van Wijk, 2000): items of `value` laid into a rectangle as near-square cells.
export function treemap(items, x, y, w, h, value = (d) => d.value) {
  const total = items.reduce((a, d) => a + value(d), 0);
  if (!total) return [];
  const scale = (w * h) / total;
  const nodes = items.map((d) => ({ d, a: value(d) * scale })).filter((n) => n.a > 0).sort((p, q) => q.a - p.a);
  const out = [];
  let rect = { x, y, w, h };
  let row = [];
  const worst = (r, side) => { const s = r.reduce((a, n) => a + n.a, 0); const mx = Math.max(...r.map((n) => n.a)), mn = Math.min(...r.map((n) => n.a)); return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn)); };
  const layout = (r) => {
    const s = r.reduce((a, n) => a + n.a, 0);
    if (rect.w >= rect.h) {
      const cw = s / rect.h; let cy = rect.y;
      for (const n of r) { const ch = n.a / cw; out.push({ d: n.d, x: rect.x, y: cy, w: cw, h: ch }); cy += ch; }
      rect = { x: rect.x + cw, y: rect.y, w: rect.w - cw, h: rect.h };
    } else {
      const ch = s / rect.w; let cx = rect.x;
      for (const n of r) { const cw = n.a / ch; out.push({ d: n.d, x: cx, y: rect.y, w: cw, h: ch }); cx += cw; }
      rect = { x: rect.x, y: rect.y + ch, w: rect.w, h: rect.h - ch };
    }
  };
  for (const n of nodes) {
    const side = Math.min(rect.w, rect.h);
    if (!row.length || worst([...row, n], side) <= worst(row, side)) row.push(n);
    else { layout(row); row = [n]; }
  }
  if (row.length) layout(row);
  return out;
}
