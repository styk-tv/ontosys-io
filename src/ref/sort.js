// Tables the server wrote whole, sortable by any column: <table data-sort>. A cell's data-v, when it has one, is
// what it sorts by (a growth class by its order, not its name). The header's text becomes a button.
for (const table of document.querySelectorAll("table[data-sort]")) {
  const ths = [...table.tHead.rows[0].cells];
  const body = table.tBodies[0];
  const original = [...body.rows];
  ths.forEach((th, i) => {
    if ("nosort" in th.dataset) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "th-sort";
    b.textContent = th.textContent;
    b.title = `Sort by ${th.textContent.toLowerCase()}`;
    th.replaceChildren(b);
    th.setAttribute("aria-sort", "none");
    b.addEventListener("click", () => {
      const was = th.getAttribute("aria-sort");
      const dir = was === "none" ? "ascending" : was === "ascending" ? "descending" : "none";
      for (const x of ths) if (x.hasAttribute("aria-sort")) x.setAttribute("aria-sort", "none");
      th.setAttribute("aria-sort", dir);
      if (dir === "none") { body.append(...original); return; }
      const key = (r) => { const c = r.cells[i]; return c.dataset.v ?? c.textContent.trim().toLowerCase(); };
      const num = original.every((r) => key(r) === "" || !isNaN(Number(key(r))));
      const rows = [...original].sort((a, b) => {
        const x = key(a), y = key(b);
        if (x === "" && y !== "") return 1;
        if (y === "" && x !== "") return -1;
        const c = num ? Number(x) - Number(y) : x.localeCompare(y, "en");
        return dir === "ascending" ? c : -c;
      });
      body.append(...rows);
    });
  });
}
