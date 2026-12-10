// Liest eine Backlisten-PDF im Browser: Text -> Artikel, Strichcode -> echter EAN (per Bildpunkte).
import { parseBacklist } from './parseBacklist.js';
import { decodeEanModules } from './ean.js';

const SCALE = 6; // 6x Aufloesung: Module sind nur ~0,6 pt breit

// Eine Pixelzeile -> 95 Module -> EAN (oder null)
function decodeRow(dark) {
  let a = dark.indexOf(true);
  let b = dark.lastIndexOf(true);
  if (a < 0 || b - a < 60) return null;
  const span = b - a + 1;
  const mods = [];
  for (let k = 0; k < 95; k++) mods.push(dark[a + Math.floor(((k + 0.5) / 95) * span)] ? 1 : 0);
  return decodeEanModules(mods);
}

function decodeBarcode(ctx, viewport, xFrom, xTo, yPdf) {
  const [px0, py] = viewport.convertToViewportPoint(xFrom, yPdf);
  const [px1] = viewport.convertToViewportPoint(xTo, yPdf);
  const x0 = Math.max(0, Math.floor(px0));
  const w = Math.max(1, Math.floor(px1 - px0));
  // mehrere Zeilen versuchen, falls eine Ziffer oder ein Rand stoert
  for (const dy of [0, 4, -4, 8, -8, 12, -12]) {
    const row = ctx.getImageData(x0, Math.round(py + dy), w, 1).data;
    const dark = new Array(w);
    for (let i = 0; i < w; i++) dark[i] = row[i * 4] * 0.3 + row[i * 4 + 1] * 0.59 + row[i * 4 + 2] * 0.11 < 128;
    const ean = decodeRow(dark);
    if (ean) return ean;
  }
  return null;
}

export async function readBacklistPdf(data, pdfjs, makeCanvas, onProgress = () => {}) {
  const doc = await pdfjs.getDocument({ data }).promise;
  const texts = [];
  const pages = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    pages.push(page);
    const tc = await page.getTextContent();
    for (const i of tc.items) texts.push({ page: n, x: i.transform[4], y: i.transform[5], str: i.str });
  }
  const parsed = parseBacklist(texts);
  if (!parsed.items.length) throw new Error('Keine Artikel gefunden. Ist das eine Bestellliste Backtheke?');

  for (let n = 1; n <= pages.length; n++) {
    onProgress(`Strichcodes lesen … Seite ${n} von ${pages.length}`);
    const onPage = parsed.items.filter((it) => it.page === n && it.eanY != null);
    if (!onPage.length) continue;
    const viewport = pages[n - 1].getViewport({ scale: SCALE });
    const canvas = makeCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await pages[n - 1].render({ canvasContext: ctx, viewport }).promise;
    for (const it of onPage) {
      // Strichcode liegt rechts in der EAN-Spalte, ca. 6-21 pt ueber der Ziffernzeile
      const ean = decodeBarcode(ctx, viewport, 491, 566, it.eanY + 13);
      if (ean) it.ean = ean;
    }
    canvas.width = canvas.height = 0;
  }

  const warnings = [...parsed.warnings];
  for (const it of parsed.items) if (!it.ean) warnings.push(`Art.-Nr. ${it.nr} (${it.name}): Strichcode nicht lesbar, EAN bleibt unverändert`);
  const items = parsed.items.map(({ page, eanY, ...rest }) => rest);
  return { ...parsed, items, warnings };
}
