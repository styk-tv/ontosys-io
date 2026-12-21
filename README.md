# ontosys.io

The site of [ontosys](https://github.com/styk-tv/ontosys): a repository's code as an RDF graph you can ask in SPARQL.

Every number on the site is ontosys's own answer at the version this repository pins, and every live part runs the
npm package [`ontosys`](https://www.npmjs.com/package/ontosys) as WebAssembly, in a Web Worker in the visitor's browser.
The figures are SVG, and they play by themselves while in view.

## How it is made

```
src/data/            the record: ontosys at the pin, read by tools/data.mjs and committed
public/data/         the builds the pages ask in the browser (gzipped N-Triples), and ontosys's own graph
tools/pages/*.mjs    one module per page; tools/pages.mjs writes every page from src/data/
tools/site.mjs       the head, header and footer every page shares, and the Content-Security-Policy
src/                 each page's own scripts and styles; src/os/ is the Worker that runs ontosys
```

The pages are written at build time, and git ignores them; `src/data/` is what is tracked.

```sh
npm ci
npm run dev        # write the pages, then serve them with Vite
npm run build      # write the pages, then build dist/
npm run verify     # the gate before a deploy (below)
```

## The pin

The version of `ontosys` in `package.json` is the pin. `npm run data` reads ontosys at the tag `v<pin>` into
`src/data/` and `public/`: the graphs are built by the command line at that version from `git archive` of the tag, so
nothing outside the tagged tree reaches the site, and every number is asked of them through the npm package.

```sh
ONTOSYS_REPO=<a clone of styk-tv/ontosys> ONTOSYS_BIN=<the ontosys command line at the pin> npm run data
npm run og         # draw public/og/ontosys.png, the link preview, again
```

## Deploy

Every push to `main` builds the site and deploys it to GitHub Pages (`.github/workflows/pages.yml`).
`npm run verify` stops the deploy unless:

- the installed `ontosys` is the pin and `src/data/` was read at it, and `dist/` carries its WebAssembly byte for byte;
- every page is under the Content-Security-Policy, with no inline script or style and nothing loaded from another origin;
- every address on this site that a page links to is built, and the sitemap names every page;
- no file, gzipped or not, carries a local path or other private name.

After the deploy, `npm run served` asks the live site for every file and checks each against the build.

## Licence

Two licences, split by what a thing is:

- **Code is MIT** (`LICENSE`): this repository's source, and what the site serves byte for byte from ontosys's
  repository (the vocabulary and cost catalog in Turtle, the explorer's screenshots).
- **Content is CC BY 4.0** (`LICENSE-CONTENT.md`): the text, figures and data the site publishes. Credit
  Peter Styk ([styk.tv](https://styk.tv)) and link [ontosys.io](https://ontosys.io) and
  [the project](https://github.com/styk-tv/ontosys).

The fonts are Inter and Space Grotesk, under the SIL Open Font License (`public/fonts/`).

The name ontosys, as used here and by its packages, means this project only: the repository
[styk-tv/ontosys](https://github.com/styk-tv/ontosys), the packages it publishes as `ontosys` on crates.io, npm and
PyPI, and its sites [ontosys.io](https://ontosys.io) and [styk.tv/ontosys](https://styk.tv/ontosys). Those are its only
official locations. Any other product, brand, trademark or claim that uses the name ontosys belongs to its respective
owner, and is not this project or connected with it.

Author: Peter Styk, [styk.tv](https://styk.tv) · [LinkedIn](https://www.linkedin.com/in/peterstyk) ·
[Discord](https://discord.gg/sTbfxV9xyU).
