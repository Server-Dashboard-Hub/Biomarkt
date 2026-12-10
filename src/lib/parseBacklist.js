// Liest die Textelemente einer "Bestellliste Backtheke" (PDF) und macht daraus Artikel.
// Eingabe: Liste von { page, x, y, str } (Koordinaten wie in pdf.js, y waechst nach oben).
// Die Spalten im PDF stehen immer an denselben x-Positionen:
//   Art.-Nr. ~33 | Name ~68 | VF ~166 | Bestelleinheit ~197 | EAN ~498-520
import { checkDigit } from './ean.js';

const near = (a, b, d) => Math.abs(a - b) <= d;

export function normGroup(g) {
  return g
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^BT\s*(TK\s+)?/, (m, tk) => 'BT ' + (tk ? 'TK ' : ''));
}

// "(W) Dinkel Hafer (R)" -> { name: 'Dinkel Hafer', retoure: true }  ("(W)" wird aus dem Namen entfernt)
export function splitFlags(raw) {
  const text = String(raw || '');
  return {
    retoure: /\(R\)/.test(text),
    name: text.replace(/\s*\((?:R|W)\)\s*/g, ' ').replace(/\s+/g, ' ').trim(),
  };
}

export function parseBacklist(items) {
  // nach Seite, dann von oben nach unten sortieren
  const all = items
    .filter((i) => i.str.trim())
    .map((i) => ({ ...i, str: i.str.trim() }))
    .sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x);

  const header = all.find((i) => /^\d{2}\.\d{2}\.\d{4}/.test(i.str));
  const filiale = all.find((i) => i.str === 'Filiale:');
  const filialeNr = filiale ? all.find((i) => i.page === filiale.page && near(i.y, filiale.y, 2) && i.x > filiale.x)?.str : '';

  // Zeilen-Anker in Lesereihenfolge: Produktgruppe, Lieferant, Artikel
  const anchors = [];
  for (const i of all) {
    if (i.x >= 45 && i.x <= 60 && i.str.startsWith('Produktgruppe:')) {
      anchors.push({ kind: 'group', page: i.page, y: i.y, text: normGroup(i.str.replace('Produktgruppe:', '')) });
    } else if (i.x >= 28 && i.x <= 40 && all.some((m) => m.page === i.page && m.str === 'Mo' && near(m.y, i.y, 3) && m.x > 200)) {
      anchors.push({ kind: 'supplier', page: i.page, y: i.y, text: i.str.replace(/\s+/g, ' ') });
    } else if (i.x >= 28 && i.x <= 45 && /^\d{4,8}$/.test(i.str)) {
      anchors.push({ kind: 'item', page: i.page, y: i.y, nr: i.str });
    }
  }

  const result = [];
  const warnings = [];
  let group = '';
  let supplier = '';
  for (const a of anchors) {
    if (a.kind === 'group') { group = a.text; continue; }
    if (a.kind === 'supplier') { supplier = a.text; continue; }

    // alle Elemente dieses Artikels: gleiche Seite, y nah an der Artikelnummer
    const row = all.filter((i) => i.page === a.page && near(i.y, a.y, 14) && i.x > 60);
    // gehoert ein Element naeher zu einem anderen Artikel, wird es dort gezaehlt
    const mine = row.filter((i) => {
      const other = anchors.find((o) => o !== a && o.kind === 'item' && o.page === a.page && Math.abs(o.y - i.y) < Math.abs(a.y - i.y));
      return !other;
    });
    const rawName = mine
      .filter((i) => i.x >= 60 && i.x < 150)
      .sort((p, q) => q.y - p.y)
      .map((i) => i.str)
      .join(' ')
      .replace(/\s+/g, ' ');
    // "(R)" = Retoure-Artikel -> als Merkmal statt im Namen
    const { name, retoure } = splitFlags(rawName);
    const vf = mine.find((i) => i.x >= 150 && i.x < 185)?.str ?? '';
    const ve = mine.find((i) => i.x >= 185 && i.x < 230)?.str ?? '';
    const digits = mine
      .filter((i) => i.x >= 480)
      .sort((p, q) => p.x - q.x)
      .map((i) => i.str)
      .join('')
      .replace(/\D/g, '');
    // Der gedruckte EAN-Text im PDF ist abgekuerzt (11 Stellen). Den echten EAN liest readPdf.js aus dem Strichcode.
    // Hier merken wir nur, wo der Strichcode steht.
    const eanItem = mine.find((i) => i.x >= 480);
    const ean = digits.length === 13 && checkDigit(digits.slice(0, 12)) === Number(digits[12]) ? digits : '';
    if (!name) warnings.push(`Art.-Nr. ${a.nr}: kein Name gefunden`);
    result.push({ group, supplier, nr: a.nr, name, ean, ve, vf, retoure, page: a.page, eanY: eanItem ? eanItem.y : null });
  }

  return {
    items: result,
    warnings,
    stand: header ? header.str : '',
    filiale: filialeNr || '',
  };
}

// ---- Vergleich mit der vorhandenen Liste ----
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const numLike = (s) => {
  const n = parseFloat(clean(s).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};
const sameNum = (a, b) => {
  const x = numLike(a), y = numLike(b);
  return x !== null && y !== null ? x === y : clean(a) === clean(b);
};

export const FIELD_LABELS = { name: 'Name', ean: 'EAN', ve: 'Bestelleinheit', vf: 'VF', retoure: 'Retoure', group: 'Produktgruppe', supplier: 'Lieferant' };
const SAME = {
  name: (a, b) => clean(a).toLowerCase() === clean(b).toLowerCase(),
  ean: (a, b) => clean(a) === clean(b),
  ve: sameNum,
  vf: sameNum,
  retoure: (a, b) => Boolean(a) === Boolean(b),
  group: (a, b) => clean(a) === clean(b),
  supplier: (a, b) => clean(a) === clean(b),
};

export function diffLists(existing, incoming) {
  const byNr = new Map(existing.map((e) => [clean(e.nr), e]));
  const seen = new Set();
  const added = [];
  const changed = [];
  let same = 0;
  for (const n of incoming) {
    const old = byNr.get(clean(n.nr));
    if (!old) { added.push(n); continue; }
    seen.add(old.id);
    const fields = Object.keys(SAME)
      .filter((f) => !(f === 'ean' && !clean(n.ean))) // nicht gelesener Strichcode ueberschreibt nichts
      .filter((f) => !SAME[f](old[f], n[f])).map((f) => ({ field: f, from: old[f] ?? '', to: n[f] ?? '' }));
    if (fields.length) changed.push({ old, next: n, fields });
    else same++;
  }
  const removed = existing.filter((e) => !seen.has(e.id) && !e.custom);
  const customKept = existing.filter((e) => !seen.has(e.id) && e.custom).length;
  return { added, changed, removed, same, customKept };
}
