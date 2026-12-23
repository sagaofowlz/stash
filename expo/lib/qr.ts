import qrcode from "qrcode-generator";

export interface QrMatrix {
  /** Modules per side, quiet zone included. */
  size: number;
  /** One SVG path covering every dark module, in module units. */
  path: string;
}

const QUIET = 2;

export function qrMatrix(text: string): QrMatrix {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();
  let path = "";
  for (let row = 0; row < count; row += 1) {
    let start = -1;
    for (let col = 0; col <= count; col += 1) {
      const dark = col < count && qr.isDark(row, col);
      if (dark && start < 0) start = col;
      if (!dark && start >= 0) {
        path += `M${start + QUIET} ${row + QUIET}h${col - start}v1h-${col - start}z`;
        start = -1;
      }
    }
  }
  return { size: count + QUIET * 2, path };
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch] ?? ch);
}

/** A printable sheet with one label: the code, the box's name, where it lives and the code to type. */
export function labelHtml(label: { payload: string; name: string; path: string; code: string }): string {
  const { size, path } = qrMatrix(label.payload);
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
@page { size: A6; margin: 8mm; }
body { margin: 0; font-family: Georgia, 'Times New Roman', serif; color: #111112; }
.label { border: 1.5pt solid #111112; border-radius: 4mm; padding: 7mm; text-align: center; }
.brand { font-size: 9pt; letter-spacing: 0.32em; text-transform: uppercase; color: #702c3d; }
svg { width: 58mm; height: 58mm; margin: 4mm auto 3mm; display: block; }
h1 { font-size: 20pt; font-weight: normal; margin: 0 0 1.5mm; }
.path { font-size: 10pt; color: #55494c; margin: 0 0 4mm; }
.code { font-family: 'Courier New', monospace; font-size: 13pt; letter-spacing: 0.18em; border-top: 0.75pt solid #111112; padding-top: 3mm; }
</style></head><body><div class="label">
<div class="brand">Stash</div>
<svg viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#111112"/></svg>
<h1>${escapeHtml(label.name)}</h1>
<p class="path">${escapeHtml(label.path)}</p>
<div class="code">${escapeHtml(label.code)}</div>
</div></body></html>`;
}
