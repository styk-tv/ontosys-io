// ontosys.io: Vite bundles and minifies every page and content-hashes every asset. The wasm is copied as a file and
// never inlined, so the bytes served are the bytes npm published (tools/verify.mjs checks this). Every page, written
// by hand or by tools/pages.mjs, gets the same head, header and footer (tools/site.mjs).
import { defineConfig } from "vite";
import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { frame } from "./tools/site.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
// a folder whose name starts with _ or . is never a page: local work kept there stays out of every build
const SKIP = new Set(["node_modules", "dist", "tools", "public", "src", "tests"]);
const pages = (dir, out = []) => {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { if (!SKIP.has(n) && !/^[_.]/.test(n)) pages(p, out); } else if (n.endsWith(".html")) out.push(p);
  }
  return out;
};

export default defineConfig(({ command }) => ({
  appType: "mpa",
  plugins: [
    { name: "ontosys-frame", transformIndexHtml: { order: "pre", handler: (html, ctx) => frame(html, ctx, command === "build") } },
  ],
  // the Workers are modules, so they can import the package; and they read the package's own glue, which its exports
  // do not name, for the memory of the instance the package made (src/os/worker.js)
  worker: { format: "es" },
  resolve: { alias: { "ontosys-glue": join(root, "node_modules/ontosys/pkg/ontosys.js") } },
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
    sourcemap: false,
    chunkSizeWarningLimit: 8000,
    rolldownOptions: { input: Object.fromEntries(pages(root).map((p) => [relative(root, p).replace(/\.html$/, "").replace(/\\/g, "/"), p])) },
  },
}));
