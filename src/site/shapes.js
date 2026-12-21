// The site's simple shapes, each an outline of K points clockwise from the top, so any one can turn into any other by
// moving each point toward its partner: the home page's field drifts them about, and an answer that relates things
// gives each kind of thing its own (a function a hexagon, a call that leaves the repository a triangle, and so on).
export const K = 36;
const TAU = Math.PI * 2;

export function polygon(n, turn = 0) {
  const corners = Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + turn + (i * TAU) / n; return [Math.cos(a), Math.sin(a)]; });
  const out = [];
  for (let k = 0; k < K; k++) {
    const t = (k / K) * n, i = Math.floor(t), f = t - i;
    const [ax, ay] = corners[i % n], [bx, by] = corners[(i + 1) % n];
    out.push([ax + (bx - ax) * f, ay + (by - ay) * f]);
  }
  return out;
}
export const circle = () => Array.from({ length: K }, (_, k) => { const a = -Math.PI / 2 + (k * TAU) / K; return [Math.cos(a), Math.sin(a)]; });
// a segment is an outline that goes out and comes back the same way
export const segment = () => Array.from({ length: K }, (_, k) => { const t = k / K; return [0, t < 0.5 ? -1 + 4 * t : 3 - 4 * t]; });

export const SHAPE = {
  circle: circle(), triangle: polygon(3), diamond: polygon(4), square: polygon(4, Math.PI / 4), pentagon: polygon(5), hexagon: polygon(6, Math.PI / 6), segment: segment(),
};
export const SHAPES = [SHAPE.circle, SHAPE.triangle, SHAPE.square, SHAPE.diamond, SHAPE.pentagon, SHAPE.hexagon, SHAPE.segment];

// part of the way (m, 0 to 1) from outline a to outline b, at (x, y), r across, turned by rot: an SVG path
export function pathOf(a, b, m, x, y, r, rot = 0) {
  const cos = Math.cos(rot), sin = Math.sin(rot);
  let d = "";
  for (let k = 0; k < K; k++) {
    const px = (a[k][0] + (b[k][0] - a[k][0]) * m) * r, py = (a[k][1] + (b[k][1] - a[k][1]) * m) * r;
    d += `${k ? "L" : "M"}${(x + px * cos - py * sin).toFixed(2)},${(y + px * sin + py * cos).toFixed(2)}`;
  }
  return d + "Z";
}
