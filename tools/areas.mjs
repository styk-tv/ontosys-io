// ontosys's own code by folder ("area"), from the self build's functions and calls (public/data/self/): how many
// functions each holds, how complex they are, the worst growth any of them states, and how many calls run between
// folders. The home page's map and /graph/ draw from it.
const ORDER = ["O1", "OLogN", "ON", "ONLogN", "ON2", "ON3", "ONK", "OExp"];

export function areas(self, functions, calls) {
  const F = functions.fields;
  const ix = Object.fromEntries(F.map((k, i) => [k, i]));
  const areaOfFile = self.files.map((f) => f.area);
  const by = new Map();
  const get = (a) => { if (!by.has(a)) by.set(a, { area: a, files: new Set(), fns: 0, cg: 0, cy: 0, worst: -1, bounded: 0, out: 0, in: 0, internal: 0, langs: new Set(), top: [] }); return by.get(a); };
  functions.rows.forEach((r, i) => {
    const a = get(areaOfFile[r[ix.file]]);
    a.files.add(r[ix.file]);
    a.fns++;
    a.cg += r[ix.cg] || 0;
    a.cy += r[ix.cy] || 0;
    const up = ORDER.indexOf(r[ix.up]);
    if (up >= 0) { a.bounded++; a.worst = Math.max(a.worst, up); }
    a.langs.add(self.files[r[ix.file]].lang);
    a.top.push(i);
  });
  const flows = new Map();
  for (const [x, y] of calls) {
    const ax = areaOfFile[functions.rows[x][ix.file]], ay = areaOfFile[functions.rows[y][ix.file]];
    if (ax === ay) { get(ax).internal++; continue; }
    get(ax).out++; get(ay).in++;
    const k = `${ax}\u0000${ay}`;
    flows.set(k, (flows.get(k) || 0) + 1);
  }
  const list = [...by.values()].map((a) => ({
    area: a.area, files: a.files.size, fns: a.fns, cg: a.cg, cy: a.cy, worst: a.worst >= 0 ? ORDER[a.worst] : null, bounded: a.bounded,
    out: a.out, in: a.in, internal: a.internal, langs: [...a.langs].filter(Boolean),
    top: a.top.sort((p, q) => (functions.rows[q][ix.cg] || 0) - (functions.rows[p][ix.cg] || 0)).slice(0, 3).map((i) => functions.rows[i][ix.label]),
  })).sort((p, q) => q.fns - p.fns);
  return { areas: list, flows: [...flows.entries()].map(([k, n]) => [...k.split("\u0000"), n]).sort((p, q) => q[2] - p[2]) };
}
