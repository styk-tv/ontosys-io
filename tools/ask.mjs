// A build the site serves, asked in SPARQL at build time through the npm package (the same WebAssembly the browser
// runs), so a page can carry an answer and the browser can ask again and compare.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { query } from "ontosys";

const root = fileURLToPath(new URL("..", import.meta.url));
const BUILDS = JSON.parse(readFileSync(root + "src/data/builds.json", "utf8"));
const cache = new Map();

export function filesOf(id) {
  if (!cache.has(id)) {
    const b = BUILDS.find((x) => x.id === id);
    if (!b) throw new Error(`no build ${id}`);
    cache.set(id, Object.fromEntries(b.files.map((f) => [f.name, gunzipSync(readFileSync(`${root}public/data/builds/${id}/${f.name}.gz`))])));
  }
  return cache.get(id);
}

export const PREFIXES = `PREFIX code: <https://ontosys.io/ns/code#>
PREFIX co: <http://codeontology.org/ontology/>
PREFIX ex: <http://example.org/code/>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
`;

export const ask = (id, sparql, limit) => query(filesOf(id), sparql, limit ? { limit } : {});
export const builds = BUILDS;
