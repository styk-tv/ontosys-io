// Code coloured, at build time for the page as it is served (tools/pages/home.mjs) and in the browser as SPARQL is
// typed (src/home/ask.js), so both colour alike: a small tokenizer for each of the three languages the home page's
// "Use it" shows, for SPARQL inside their strings, and for SPARQL on its own. Each token is a <span class="tk-…">;
// the colours are in src/site/site.css.
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const span = (cls, s) => `<span class="tk-${cls}">${esc(s)}</span>`;

// SPARQL inside a string: its keywords, its variables and its IRIs, each in its own colour
export function sparql(s) {
  let out = "", i = 0;
  const re = /(\b(?:PREFIX|SELECT|CONSTRUCT|ASK|DESCRIBE|WHERE|OPTIONAL|FILTER|ORDER BY|GROUP BY|LIMIT|DESC|ASC|DISTINCT|COUNT|AS|a)\b)|(\?[A-Za-z_]\w*)|(<[^<>\s]+>)|([A-Za-z]+:[A-Za-z_]\w*)/g;
  let m;
  while ((m = re.exec(s))) {
    out += esc(s.slice(i, m.index));
    out += m[1] ? (m[1] === "a" ? esc(m[1]) : span("sk", m[1])) : m[2] ? span("sv", m[2]) : m[3] ? span("si", m[3]) : span("sp", m[4]);
    i = m.index + m[0].length;
  }
  return out + esc(s.slice(i));
}
const str = (s) => `<span class="tk-s">${/SELECT|PREFIX|CONSTRUCT/.test(s) ? sparql(s) : esc(s)}</span>`;

function scan(code, rules) {
  let out = "", i = 0;
  while (i < code.length) {
    let hit = null;
    for (const [re, as] of rules) {
      re.lastIndex = i;
      const m = re.exec(code);
      if (m && m.index === i && m[0].length) { hit = [m, as]; break; }
    }
    if (!hit) { out += esc(code[i]); i++; continue; }
    const [m, as] = hit;
    out += typeof as === "function" ? as(m) : as === "s" ? str(m[0]) : span(as, m[0]);
    i += m[0].length;
  }
  return out;
}

const SH = [
  [/#[^\n]*/y, "c"],
  [/"(?:[^"\\]|\\.)*"|'[^']*'/y, "s"],
  [/https?:\/\/[^\s|]+/y, "u"],
  [/(?<=(?:^|\n)(?:cargo|npm|pip|ontosys) )[a-z]+/y, "sub"],
  [/(?<=^|\n|\|\s?|\$\(\s?)[a-z][\w.-]*/y, "cmd"],
  [/(?<=\s)--?[A-Za-z][\w-]*/y, "fl"],
  [/[|&;]/y, "p"],
];
const KW_JS = /\b(?:import|from|const|let|await|async|new|return|export|for|of|if|else|function)\b/y;
const JS = [
  [/\/\/[^\n]*/y, "c"],
  [/`(?:[^`\\]|\\.)*`|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/y, "s"],
  [KW_JS, "k"],
  [/\b\d[\d_.]*\b/y, "n"],
  [/[A-Za-z_$][\w$]*(?=\s*\()/y, "f"],
  [/[A-Za-z_$][\w$]*/y, (m) => esc(m[0])],
  [/[{}()[\];,.=]/y, "p"],
];
const KW_PY = /\b(?:import|from|def|return|for|in|with|as|if|else|not|and|or|None|True|False)\b/y;
const PY = [
  [/#[^\n]*/y, "c"],
  [/[rb]?"""[\s\S]*?"""|[rb]?"(?:[^"\\\n]|\\.)*"|[rb]?'(?:[^'\\\n]|\\.)*'/y, "s"],
  [KW_PY, "k"],
  [/\b\d[\d_.]*\b/y, "n"],
  [/[A-Za-z_]\w*(?=\s*\()/y, "f"],
  [/[A-Za-z_]\w*/y, (m) => esc(m[0])],
  [/[{}()[\]:,.=]/y, "p"],
];
// SPARQL on its own, as a person types it: IRIs before comments, since an IRI may hold a #
const SQ = [
  [/<[^<>\s]*>/y, "si"],
  [/#[^\n]*/y, "c"],
  [/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/y, "s"],
  [/\b(?:PREFIX|BASE|SELECT|CONSTRUCT|ASK|DESCRIBE|WHERE|OPTIONAL|FILTER|UNION|MINUS|BIND|VALUES|ORDER BY|GROUP BY|HAVING|LIMIT|OFFSET|DESC|ASC|DISTINCT|REDUCED|COUNT|SUM|MIN|MAX|AVG|SAMPLE|GROUP_CONCAT|SEPARATOR|AS|NOT|EXISTS|IN|STR|LANG|REGEX|CONTAINS|STRSTARTS|BOUND|IF|COALESCE)\b/iy, "sk"],
  [/[?$][A-Za-z_]\w*/y, "sv"],
  [/\b\d+(?:\.\d+)?\b/y, "n"],
  [/[A-Za-z][\w-]*:[\w-]*|:[\w-]+/y, "sp"],
  [/\ba\b/y, "sk"],
  [/[{}()[\].;,*+|^/=<>!]/y, "p"],
  [/[A-Za-z_]\w*/y, (m) => esc(m[0])],
];
export const sparqlCode = (code) => scan(code, SQ);

// the first line of each is how to install: the command, coloured as shell
export function highlight(code, lang) {
  if (lang === "sh") return scan(code, SH);
  const [first, ...rest] = code.split("\n");
  const head = /^(npm|pip|cargo) /.test(first) ? scan(first, SH) : null;
  const body = head === null ? code : rest.join("\n");
  const html = scan(body, lang === "py" ? PY : JS);
  return head === null ? html : `${head}\n${html}`;
}
