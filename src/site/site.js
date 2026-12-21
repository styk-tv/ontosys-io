// Every page: the light-or-dark switch. Pages with figures import ./svg.js and ./scene.js themselves.
const theme = document.getElementById("theme");
if (theme) {
  theme.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("ontosys-theme", next); } catch {}
  });
}

// a page with a form loads what sends it
if (document.querySelector("form.contact[data-send]")) import("./forms.js");
