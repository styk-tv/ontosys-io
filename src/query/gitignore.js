// What git leaves out of a folder, read from its own rules: the .gitignore files at every level, the .ignore files
// that ontosys's walker also honours, and .git/info/exclude, with git's precedence (a deeper file over a shallower,
// .ignore over .gitignore, the later rule in a file over the earlier; a folder left out takes all it holds). Global
// excludes live outside the folder, so they are not read. Patterns as gitignore(5) gives them.

function glob(p) {
  let re = "";
  for (let i = 0; i < p.length; i++) {
    const c = p[i];
    if (c === "\\" && i + 1 < p.length) { re += esc(p[++i]); continue; }
    if (c === "*") {
      if (p[i + 1] === "*") {
        const start = i === 0 || p[i - 1] === "/";
        let j = i; while (p[j] === "*") j++;
        const end = j === p.length || p[j] === "/";
        if (start && end) {
          if (j === p.length) { re += i === 0 ? ".*" : ".*"; i = j - 1; continue; } // "abc/**": all inside
          re += "(?:.*/)?"; i = j; continue; // "**/" at the start or in the middle: no folder or any
        }
        re += "[^/]*"; i = j - 1; continue; // other runs of stars are single stars
      }
      re += "[^/]*"; continue;
    }
    if (c === "?") { re += "[^/]"; continue; }
    if (c === "[") {
      let j = i + 1;
      if (p[j] === "!" || p[j] === "^") j++;
      if (p[j] === "]") j++;
      while (j < p.length && p[j] !== "]") j++;
      if (j >= p.length) { re += "\\["; continue; } // no closing bracket: a plain [
      let body = p.slice(i + 1, j);
      const neg = body[0] === "!" || body[0] === "^";
      if (neg) body = body.slice(1);
      body = body.replace(/\\(.)/g, "$1").replace(/[\\\]^]/g, "\\$&");
      re += neg ? `[^/${body}]` : `[${body}]`;
      i = j; continue;
    }
    re += esc(c);
  }
  return re;
}
const esc = (c) => c.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

// one file's rules, in order
export function rules(text) {
  const out = [];
  for (let line of text.split(/\r?\n/)) {
    line = line.replace(/(?<!\\) +$/, ""); // trailing spaces, unless escaped
    if (line.endsWith("\\ ")) line = line.slice(0, -2) + " ";
    if (!line || line.startsWith("#")) continue;
    let neg = false;
    if (line.startsWith("!")) { neg = true; line = line.slice(1); }
    else if (line.startsWith("\\!") || line.startsWith("\\#")) line = line.slice(1);
    let dirOnly = false;
    if (line.endsWith("/") && !line.endsWith("\\/")) { dirOnly = true; line = line.replace(/\/+$/, ""); }
    if (!line) continue;
    const anchored = line.includes("/");
    if (line.startsWith("/")) line = line.slice(1);
    const body = glob(line);
    out.push({ re: new RegExp(anchored ? `^${body}$` : `^(?:.*/)?${body}$`), neg, dirOnly });
  }
  return out;
}

export class Ignorer {
  constructor() { this.at = new Map(); this.exclude = []; this.count = 0; }
  // the rules of an ignore file in folder `dir` ("" at the top); `.ignore` outranks `.gitignore` in the same folder
  add(dir, name, text) {
    const r = rules(text);
    if (!r.length) return;
    this.count += r.length;
    if (name === ".git/info/exclude") { this.exclude = r; return; }
    const sets = this.at.get(dir) || { ignore: [], gitignore: [] };
    sets[name === ".ignore" ? "ignore" : "gitignore"] = r;
    this.at.set(dir, sets);
  }
  get any() { return this.count > 0; }
  #match(path, isDir) {
    const parts = path.split("/");
    for (let i = parts.length - 1; i >= 0; i--) {
      const sets = this.at.get(parts.slice(0, i).join("/"));
      if (!sets) continue;
      const rel = parts.slice(i).join("/");
      for (const list of [sets.ignore, sets.gitignore]) {
        for (let k = list.length - 1; k >= 0; k--) {
          const r = list[k];
          if (r.dirOnly && !isDir) continue;
          if (r.re.test(rel)) return !r.neg;
        }
      }
    }
    for (let k = this.exclude.length - 1; k >= 0; k--) {
      const r = this.exclude[k];
      if (r.dirOnly && !isDir) continue;
      if (r.re.test(path)) return !r.neg;
    }
    return false;
  }
  // is this path left out: by a rule of its own, or because a folder above it is
  ignored(path, isDir = false) {
    if (!this.any) return false;
    const parts = path.split("/");
    for (let i = 1; i < parts.length; i++) if (this.#match(parts.slice(0, i).join("/"), true)) return true;
    return this.#match(path, isDir);
  }
}
