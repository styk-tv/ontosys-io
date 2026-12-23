// A digest as something to look at: its 32 bytes as 32 bars, each coloured by its top three bits (the site's eight
// growth colours, used here only as eight colours) and as tall as its other five. Two strips of the same bytes are the
// same picture, and one changed byte is a bar that differs. Plain strings, so the page's generator can write the
// command line's strips before any script runs and the browser writes the ones it computes.
const C = ["O1", "OLogN", "ON", "ONLogN", "ON2", "ON3", "ONK", "OExp"];
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function fingerprint(hex, label) {
  const bytes = hex ? hex.match(/../g).map((b) => parseInt(b, 16)) : null;
  const cells = Array.from({ length: 32 }, (_, i) => {
    if (!bytes) return `<rect class="fp-e" x="${i * 10 + 1}" y="11" width="8" height="6" rx="2"/>`;
    const h = 6 + Math.round(((bytes[i] & 31) / 31) * 11);
    return `<rect class="gf-${C[bytes[i] >> 5]}" x="${i * 10 + 1}" y="${18 - h}" width="8" height="${h}" rx="2"/>`;
  }).join("");
  return `<svg class="fp${bytes ? "" : " fp-none"}" viewBox="0 0 320 18" preserveAspectRatio="none" role="img" aria-label="${esc(label)}">${cells}</svg>`;
}

// one output file: what was built here over what the command line wrote, each as a strip and its first characters
export function digestCard({ name, bytes, here, cli, edited }) {
  const state = !here ? "" : here === cli ? " ok" : " no";
  const verdict = !here ? "not built yet" : here === cli ? "✓ the same bytes" : edited ? "your edit: other bytes" : "✗ other bytes";
  const row = (who, hex, fresh) => `<div class="lv-dg-r${fresh ? " fresh" : ""}"><span>${who}</span>${fingerprint(hex, hex ? `${who}: SHA-256 ${hex}` : `${who}: not built yet`)}<code${hex ? ` title="${hex}"` : ""}>${hex ? `${hex.slice(0, 12)}…` : "·"}</code></div>`;
  return `<div class="lv-dg${state}"><div class="lv-dg-h"><span class="lv-dg-n"><code>${esc(name)}</code><span class="lv-dg-b">${bytes == null ? "" : `${Number(bytes).toLocaleString("en-GB")} bytes`}</span></span><span class="lv-dg-v">${verdict}</span></div>${row("built here", here, true)}${row("command line", cli, false)}</div>`;
}
