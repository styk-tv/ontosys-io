// The repository's own guides (ONTOSYS.CLI.md, ONTOSYS.SERVE.md at the pin) as this site shows them: links to the
// guides this site renders point here, links into the repository point at the tag, the screenshots are served here.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { at } from "../site.mjs";

export function rewriter(here) {
  return (h) => {
    if (/^(https?:|mailto:)/.test(h)) return h;
    if (h.startsWith("#")) return here ? `${here}${h}` : h;
    const [p, frag] = h.split("#");
    const f = frag ? `#${frag}` : "";
    if (p === "ONTOSYS.CLI.md") return `/cli/${f}`;
    if (p === "ONTOSYS.SERVE.md") return `/explorer/${f}`;
    if (/^lib\/rust\/ontology\/?$/.test(p)) return "/ns/";
    if (p.startsWith("web/screenshots/")) return `/explorer/${p.split("/").pop()}`;
    return at(p.replace(/^\.\//, "")) + f;
  };
}

// a markdown document cut at its "## " headings (outside code fences): [{ title, text }], the part before the first
// heading with title null
export function sections(md) {
  const out = [{ title: null, lines: [] }];
  let fence = false;
  for (const line of md.split("\n")) {
    if (/^```/.test(line)) fence = !fence;
    if (!fence && /^## /.test(line)) out.push({ title: line.slice(3).trim(), lines: [] });
    out[out.length - 1].lines.push(line);
  }
  return out.map((s) => ({ title: s.title, text: s.lines.join("\n") }));
}

// a PNG's width and height, from its header
export function pngSize(root, path) {
  const b = readFileSync(join(root, "public", path));
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}
// the screenshots as images with their size, each a link to the full picture
export const shots = (root, html) => html.replace(/<img src="(\/explorer\/[\w-]+\.png)" alt="([^"]*)" loading="lazy">/g, (_, src, alt) => { const [w, h] = pngSize(root, src); return `<a class="shot" href="${src}"><img src="${src}" alt="${alt}" width="${w}" height="${h}" loading="lazy"></a>`; });
