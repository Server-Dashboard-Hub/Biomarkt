// Druck-Planung: eine einheitliche Zeilenhoehe fuer alle Baecker, so gewaehlt, dass moeglichst wenige Seiten entstehen.
// Kleine Baecker, die komplett auf den Rest der vorherigen Seite passen, teilen sich diese Seite
// (statt fuer wenige Artikel ein eigenes Blatt zu verbrauchen). Alle Masse in mm (A4 quer).
// Gemessen im Druck (Chrome, A4 quer, Rand oben 6 mm / unten 13 mm -> 191 mm Inhalt):
// Tabellenkopf ~13,2 mm + Zeilenabstand -> ca. 176 mm fuer Zeilen; kleine Reserve abgezogen.
// Die Seitenumbrueche werden danach FEST gesetzt (siehe "breaks"), deshalb darf die Planung
// nie mehr auf eine Seite packen, als wirklich passt.
const PAGE_BODY = 184 - 5 - 1.5; // Rand oben 6 mm, unten 5 mm; 5 mm Reserve fuer die Seitenzahl
const FIRST_PAGE_TOP = 19.5; // Titel/Legende/KW nur auf Seite 1
const cap = (page) => (page === 1 ? PAGE_BODY - FIRST_PAGE_TOP : PAGE_BODY);
const GAP = 0.95; // Abstand zwischen Zeilen (0,8 mm im CSS + Reserve)
const H_BAKER = 14.2 + GAP; // Baecker-Leiste
const H_GROUP = 5.9 + GAP; // Produktgruppen-Zeile
const JOIN_GAP = 4.9; // Abstand, wenn ein Baecker auf derselben Seite folgt

// Erlaubte Zeilenhoehen, groesste zuerst. Mit Barcode nicht kleiner als 10 mm.
export const ROW_HEIGHTS_EAN = [13, 12, 11, 10.5, 10];
export const ROW_HEIGHTS_NOEAN = [10, 9, 8, 7.5];

function simulate(blocks, rh) {
  let pages = 0;
  let used = Infinity; // erzwingt Start auf Seite 1
  const newPage = {};
  const breaks = {}; // "baecker|abschnitt|artikel" -> neue Seite beginnt vor diesem Artikel
  const ends = {}; // gleicher Schluessel (oder "B|baecker") -> { n: Seite, die davor endet, rest: freie mm }
  const rows = []; // Artikel pro Seite (um Seiten mit nur 1-2 Artikeln zu vermeiden)
  const startPage = (key) => {
    if (pages > 0) ends[key] = { n: pages, rest: Math.max(0, cap(pages) - used) };
    pages += 1;
    used = 0;
    rows[pages] = 0;
  };
  blocks.forEach((b) => {
    if (!b.counts.some((c) => c > 0)) return;
    const total = H_BAKER + b.counts.reduce((s, c) => s + H_GROUP + c * (rh + GAP), 0);
    let fresh = true;
    if (pages > 0 && used + JOIN_GAP + total <= cap(pages)) {
      fresh = false;
      used += JOIN_GAP;
    } else {
      startPage('B|' + b.key);
    }
    newPage[b.key] = fresh;
    const put = (h, key) => {
      if (used + h > cap(pages)) {
        startPage(key);
        breaks[key] = true;
      }
      used += h;
      rows[pages] += 1;
    };
    let firstSec = true;
    b.counts.forEach((count, si) => {
      if (!count) return; // Abschnitt wird nicht gedruckt (Index bleibt fuer die Zuordnung erhalten)
      // Baecker-Leiste und Gruppenzeile haengen immer an ihrem ersten Artikel
      put((firstSec ? H_BAKER : 0) + H_GROUP + rh + GAP, b.key + '|' + si + '|0');
      firstSec = false;
      for (let k = 1; k < count; k++) put(rh + GAP, b.key + '|' + si + '|' + k);
    });
  });
  const fewest = Math.min(...rows.filter((n) => n !== undefined));
  const last = { n: pages, rest: Math.max(0, cap(pages) - used) };
  return { pages, newPage, breaks, ends, last, fewest };
}

// blocks: [{ key, counts: [Artikel je Produktgruppe, nur gedruckte] }] in Druckreihenfolge
// Waehlt die groesste Zeilenhoehe mit der kleinsten Seitenzahl, bei der keine Seite nur ein paar Artikel hat.
export function planPrint(blocks, withBarcode) {
  const list = withBarcode ? ROW_HEIGHTS_EAN : ROW_HEIGHTS_NOEAN;
  const runs = list.map((rh) => ({ rh, ...simulate(blocks, rh) }));
  const min = Math.min(...runs.map((r) => r.pages));
  const best = runs.filter((r) => r.pages === min);
  // sonst: die Variante, deren duennste Seite die meisten Artikel hat (bei Gleichstand die groessere Zeile)
  const pick = best.find((r) => r.fewest >= 6) || best.reduce((x, r) => (r.fewest > x.fewest ? r : x), best[0]);
  return { rh: pick.rh, pages: pick.pages, newPage: pick.newPage, breaks: pick.breaks, ends: pick.ends, last: pick.last };
}
