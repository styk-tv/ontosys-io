// /graph/: ontosys's own code, read by ontosys. Each figure in its own module; the data is the summary written when
// the site was built (src/data/gen/graph.json), and the whole table of functions and calls, fetched when needed.
import "./graph.css";
import { mountFolders } from "./folders.js";
import { mountExplorer } from "./explore.js";
import { mountPhases, mountGrowth, mountWhy, mountHot, mountCycles } from "./stats.js";
import { loadFull } from "./data.js";

mountPhases();
mountFolders();
mountExplorer();
mountHot();
mountGrowth();
mountWhy();
mountCycles();
// the table every folder and function needs: fetched once the page is idle, so opening one is quick
(window.requestIdleCallback || ((f) => setTimeout(f, 1500)))(() => loadFull().catch(() => {}), { timeout: 4000 });
