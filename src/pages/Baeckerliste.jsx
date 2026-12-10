import { Fragment, memo, useCallback, useEffect, useMemo, useState } from 'react';
import { storage } from '../lib/storage.js';
import { useSharedItems } from '../lib/useSharedItems.js';
import Tick from '../components/Tick.jsx';
import ImportDialog from '../components/ImportDialog.jsx';
import Barcode from '../components/Barcode.jsx';
import ItemDialog from '../components/ItemDialog.jsx';
import Confirm from '../components/Confirm.jsx';
import PrintDialog from '../components/PrintDialog.jsx';
import { planPrint } from '../lib/printplan.js';
import { GROUPS } from '../data/groups.js';
import { useScrollLock } from '../lib/useScrollLock.js';


// Diese Spalten erscheinen NUR im Ausdruck (zum Ausfuellen von Hand).
const DAYS = [
  { key: 'mo', label: 'Montag' },
  { key: 'di', label: 'Dienstag' },
  { key: 'mi', label: 'Mittwoch' },
  { key: 'do', label: 'Donnerstag' },
  { key: 'fr', label: 'Freitag' },
  { key: 'sa', label: 'Samstag' },
];
// Sichtbare Spalten im Druck (muss zur <colgroup> passen, sonst entstehen leere Extra-Spalten)
const printCols = (po) => 9 - (po.barcode ? 0 : 2) + (po.days ? DAYS.length * 4 : 0);
const ORDER_ROWS = 3; // Zeilen pro Wochentag auf dem Kundenbestellungs-Blatt
const ORDER_DAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

const DEFAULT_PRINT = { offSuppliers: [], orders: true, standing: false, barcode: true, days: true };
const STANDING_ROWS = 3; // Zeilen pro Wochentag auf dem Dauerbestellungs-Blatt (nur Papier, keine Kundendaten in der App)

/* ---------- Baecker = Firma (Teil vor " / "). Die Zentrale hat viele Unter-Baecker auf EINEM Blatt ---------- */
const companyOf = (supplier) => supplier.split(' / ')[0].trim();
const subOf = (supplier) => (supplier.includes(' / ') ? supplier.split(' / ').slice(1).join(' / ').trim() : supplier);
// Kurzer, sauberer Baeckername fuer Ueberschriften ("Beumer & Lutum GmbH / Beumer & Lutum" -> "Beumer & Lutum")
const cleanName = (s) => s.replace(/ GmbH.*$/, '').replace(/ - Zentrale$/, '').replace(/\.$/, '').trim();

/* ---------- TK-Ware (BT TK ...) kommt immer zur Zentrale, egal von welchem Baecker ---------- */
// Die Zentrale wird aus den Daten erkannt (Firmenname endet auf "- Zentrale"), sie steht nicht im Code.
const isCentral = (company) => /-\s*Zentrale$/i.test(company || '');
let CENTRAL = '';
const findCentral = (items) => {
  const hit = items.find((it) => isCentral(companyOf(it.supplier || '')));
  CENTRAL = hit ? companyOf(hit.supplier) : '';
};
const isTK = (group) => /^BT TK/i.test(group || '');
const supOf = (it) =>
  CENTRAL && isTK(it.group) && !isCentral(companyOf(it.supplier)) ? `${CENTRAL} / ${subOf(it.supplier)}` : it.supplier;

/* ---------- Brot / Broetchen fuer die Optik ---------- */
const kindOf = (group) => (/BR(Ö|OE)TCHEN/i.test(group || '') ? 'broetchen' : /BROT/i.test(group || '') ? 'brot' : '');
// Retoure-Artikel stehen innerhalb einer Gruppe immer zusammen (oben)
const retoureFirst = (list) => [...list.filter((it) => it.retoure), ...list.filter((it) => !it.retoure)];
// Im Druck ohne "BT " davor: "BT BROT" -> "BROT", "BT TK Brot" -> "TK Brot"
const noBT = (t) => String(t || '').replace(/^BT\s+/i, '');

/* ---------- Sortierung: immer zuerst nach Baecker ---------- */
// Feste Reihenfolge der Baecker, danach alle anderen alphabetisch.
const BAKER_ORDER = ['biobackhaus', 'zeit für brot', 'märkisch', 'beumer'];
const bakerRank = (supplier) => {
  const s = companyOf(supplier).toLowerCase(); // nur die Firma zaehlt (TK von BioBackHaus gehoert zur Zentrale)
  const i = BAKER_ORDER.findIndex((k) => s.includes(k));
  return i < 0 ? BAKER_ORDER.length : i;
};
const GROUP_ORDER = GROUPS;
const groupRank = (g) => {
  const i = GROUP_ORDER.indexOf(g);
  return i < 0 ? GROUP_ORDER.length : i;
};
// Baecker -> Produktgruppe -> (Retoure zusammen oben) -> Artikelname
function sortItems(list) {
  return [...list].sort(
    (a, b) =>
      bakerRank(supOf(a)) - bakerRank(supOf(b)) ||
      supOf(a).localeCompare(supOf(b), 'de') ||
      groupRank(a.group) - groupRank(b.group) ||
      a.group.localeCompare(b.group, 'de') ||
      (b.retoure ? 1 : 0) - (a.retoure ? 1 : 0) ||
      a.name.localeCompare(b.name, 'de')
  );
}

/* Stern: Artikel ist beim letzten PDF-Import neu dazugekommen */
function Star() {
  return (
    <svg className="star" viewBox="0 0 24 24" role="img" aria-label="Neu">
      <title>Neu im letzten Import</title>
      <polygon points="12,1.8 15.2,8.3 22.3,9.3 17.1,14.3 18.4,21.4 12,18 5.6,21.4 6.9,14.3 1.7,9.3 8.8,8.3" />
    </svg>
  );
}

/* ---------- Eine Artikelzeile ---------- */
const Row = memo(function Row({ item, onEdit, onScan, onTogglePrint, alt, brk, pg, days = true }) {
  const off = item.print === false; // Artikel vom Ausdruck ausgenommen
  // Artikel mit nur 1 Verkaufstag werden nicht gezogen: im Druck fehlt dort das Ziehen-Feld
  const vfNum = parseFloat(String(item.vf).replace(',', '.'));
  const noPull = vfNum === 1;
  return (
    <tr
      className={
        'item' + (brk ? ' pg-break' : '') + (alt ? ' alt' : '') + (off ? ' off' : '') + (item.retoure ? ' retoure' : '') + (noPull ? ' one' : '') + (kindOf(item.group) ? ' k-' + kindOf(item.group) : '')
      }
    >
      <td className="c-nr">{item.nr}</td>
      <td className="print-col c-gs" />
      {/* Nur im Druck: Barcode links neben dem Artikelnamen */}
      <td className="print-col c-ean-l">{item.ean ? <Barcode code={item.ean} plain className="bc-print" /> : null}</td>
      <td className="print-col c-gs" />
      {/* Nur im Druck: VE links neben dem Artikel */}
      <td className="print-col c-vel">{item.ve}</td>
      <td className="print-col c-gs" />
      <td className="c-name">
        <div className="name-wrap">
          <span className="name">{item.name}</span>
          {item.neu && <Star />}
          {item.retoure && (
            <span className="r-badge" title="Retoure">
              R
            </span>
          )}
          {/* Nur im Druck: Brot-Symbol immer ganz rechts (bei Retoure rechts neben dem Etikett) */}
          {kindOf(item.group) === 'brot' && (
            <span className="k-name-icon">
              <KindIcon kind="brot" />
            </span>
          )}
        </div>
      </td>
      <td className="print-col c-gs" />
      <td className="c-num c-vf">
        {item.vf ? <span className="pill">{item.vf}</span> : null}
        {!days && <PageMark pg={pg} mid />}
      </td>
      {DAYS.map((d) => {
        // Ziehen = Ware vom Vortag, die noch verkauft wird. Samstag raeumen wir alles mit 2 Tagen raus
        // (Sonntag zu), deshalb gibt es am Montag Ziehen erst ab 3 Tagen, sonst ab 2 Tagen.
        const minVf = d.key === 'mo' ? 3 : 2;
        const pull = !(vfNum > 0 && vfNum < minVf);
        return (
          <Fragment key={d.key}>
            <td className="print-col c-gap" />
            {/* kein Ziehen: Ziehen-Feld bleibt leer, Abschrift ist ein eigener runder Kasten */}
            {pull ? (
              <>
                <td className="print-col c-z" />
                <td className="print-col c-gs c-gsd" />
                <td className="print-col c-a">{days && d.key === 'sa' && <PageMark pg={pg} />}</td>
              </>
            ) : (
              // kein Ziehen: Abschrift-Kachel in gleicher Groesse mittig im Tag, links und rechts frei
              <td className="print-col c-solo" colSpan={3}>
                {days && d.key === 'sa' && <PageMark pg={pg} />}
                <div className="solo-tile" />
              </td>
            )}
          </Fragment>
        );
      })}
    </tr>
  );
});

/* ---------- Bildschirm: schmale Karten nebeneinander ---------- */
const BoardRow = memo(function BoardRow({ item, onEdit, onTogglePrint }) {
  const off = item.print === false;
  const one = Number(String(item.vf).replace(',', '.')) === 1;
  return (
    <div className={'b-row' + (off ? ' off' : '')} title={`Art.-Nr. ${item.nr}`}>
      <label className="pick" title={off ? 'Wird nicht gedruckt' : 'Wird mitgedruckt'}>
        <input type="checkbox" checked={!off} onChange={() => onTogglePrint(item.id)} aria-label={`${item.name} mitdrucken`} />
        <Tick />
      </label>
      <span className="b-name">
        <span className="b-name-text">{item.name}</span>
        {item.retoure && <span className="r-badge" title="Retoure">R</span>}
        {item.neu && <Star />}
      </span>
      <span className={'b-vf' + (one ? ' one' : '')}>{item.vf}</span>
      <span className="b-ve">{item.ve}</span>
      <button type="button" className="b-edit" onClick={() => onEdit(item)} title="Bearbeiten" aria-label={`${item.name} bearbeiten`}>
        ✎
      </button>
    </div>
  );
});

// Abschnitte einer Baecker-Karte: bei mehreren Baeckern (Zentrale) ein Abschnitt je Baecker, sonst je Produktgruppe
function sectionsOf(block) {
  if (block.multi) {
    return [...new Set(block.groups.map((g) => g.supplier))].map((sup) => {
      const items = retoureFirst(block.groups.filter((g) => g.supplier === sup).flatMap((g) => g.items));
      return { key: sup, label: subOf(sup), count: items.length, items, kind: '' };
    });
  }
  return block.groups.map((g) => ({ key: g.supplier + '|' + g.group, label: g.group, count: null, items: retoureFirst(g.items), kind: kindOf(g.group) }));
}

function BoardCard({ block, rest, onEdit, onScan, onTogglePrint, onTogglePrintMany }) {
  const sections = sectionsOf(block);
  return (
    <section className={'b-card acc-' + Math.min(bakerRank(block.key), 4)}>
      <header className="b-head">
        <h3>{rest ? `Sonstiges · ${block.title}` : block.title}</h3>
        <span className="span-count">{block.count}</span>
      </header>
      <div className="b-colrow" aria-hidden="true">
        <span />
        <span />
        <span title="Tage verkaufsfähig">VF</span>
        <span title="Bestelleinheit">VE</span>
        <span />
      </div>
      <div className="b-cols">
        {sections.map((sec) => (
          <div className="b-group" key={sec.key}>
            <div className="b-sup">
              {sec.label}
              {sec.count != null && <em>{sec.count}</em>}
            </div>
            {sec.items.map((it) => (
              <BoardRow key={it.id} item={it} onEdit={onEdit} onTogglePrint={onTogglePrint} />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------- Ueberschriftenzeile (Gruppe / Lieferant) ---------- */
function KindIcon({ kind }) {
  if (kind === 'brot')
    return (
      <svg className="k-icon" viewBox="0 0 32 20" aria-hidden="true">
        <path d="M3 14c0-6 6-11 13-11s13 5 13 11c0 2-1.5 3-3.5 3h-19C4.5 17 3 16 3 14z" />
        <path className="cut" d="M10 6l-2 5M16 5l-1.5 6M22 6l-1 5" />
      </svg>
    );
  return null;
}

// Kuerzel fuer das Baecker-Schild: "BioBackHaus" -> BBH, "Zeit für Brot" -> ZB, "Beumer & Lutum" -> B&L
const initials = (name) => {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) {
    const caps = words[0].replace(/[^A-ZÄÖÜ]/g, '');
    return (caps.length > 1 ? caps : words[0].slice(0, 2)).slice(0, 3);
  }
  return words
    .filter((w) => w === '&' || /^[A-ZÄÖÜ]/.test(w))
    .map((w) => (w === '&' ? '&' : w[0]))
    .join('')
    .slice(0, 3);
};

function SpanRow({ className, text, count, id, kind, leftSpan = 9, span = 33 }) {
  const content = (
    <>
      <span className="span-text">{text}</span>
      {count != null && <span className="span-count">{count}</span>}
    </>
  );
  // Druck: ohne "BT" davor, bei Brot/Broetchen mit Symbol
  const printContent = (
    <>
      <KindIcon kind={kind} />
      <span className="span-text">{noBT(text)}</span>
      {count != null && <span className="span-count">{count}</span>}
    </>
  );
  const isSup = className.startsWith('sup');
  return (
    <tr className={className} id={id}>
      {isSup ? (
        <>
          {/* Druck: Band von Art.-Nr. bis VF, Name mittig; danach je Tag ein eigener Block */}
          <td className="span-print sp-e sp-name sp-band" colSpan={leftSpan}>
            {printContent}
          </td>
          {DAYS.map((d) => (
            <Fragment key={d.key}>
              <td className="span-print sp-e c-gap" />
              <td className="span-print sp-e sp-day day-cell" colSpan={3}>
                {d.label.slice(0, 2)}
              </td>
            </Fragment>
          ))}
        </>
      ) : (
        <td className="span-print" colSpan={span}>
          {className === 'grp' && <span className="grp-badge">{initials(text)}</span>}
          {content}
        </td>
      )}
    </tr>
  );
}

/* ---------- Seitenzahl unten rechts auf jeder Druckseite (als Zeile, nicht in der Browser-Fusszeile) ---------- */
// Seitenzahl haengt am letzten Artikel einer Seite und wird nur optisch nach unten geschoben.
// Sie nimmt keinen Platz ein und kann so nie eine eigene (leere) Seite erzeugen.
function PageMark({ pg, mid }) {
  if (!pg || !pg.at) return null;
  // mid: Anker sitzt in der Zellmitte (VF-Spalte) statt oben
  // nie hoeher als direkt unter dem letzten Artikel
  const below = mid ? pg.rh / 2 + 1 : pg.rh + 1;
  const top = Math.max(below, pg.rh + pg.at.rest - 12.5 - (mid ? pg.rh / 2 + 2 : 0));
  return (
    <div className="pg-anchor">
      <span className="pg-pill" style={{ top: top + 'mm' }}>
        <small>Seite</small> {pg.at.n}
        <em>/ {pg.total}</em>
      </span>
    </div>
  );
}

/* ---------- KW / Woche ab zum Ausfuellen ---------- */
// Bestell-Blaetter (nur Papier, keine Kundendaten in der App): je Seite 3 Wochentage,
// pro Bestellung eine grosse runde Zeile mit kleinen Feld-Beschriftungen statt Tabellenlinien
function OrderSheet({ title, rows, full = false }) {
  const halves = [ORDER_DAYS.slice(0, 3), ORDER_DAYS.slice(3)];
  return (
    <>
      {halves.map((days, hi) => (
        <section key={hi} className={'print-sheet o2' + (full ? '' : ' o2-standing')} aria-hidden="true">
          <div className="o2-head">
            <strong className="o2-title">{title}</strong>
            <span className="o2-range">
              {days[0]} – {days[days.length - 1]}
            </span>
          </div>
          {days.map((day) => (
            <div key={day} className="o2-day">
              <div className="o2-tag">
                <b>{day.slice(0, 2)}</b>
                <span>{day}</span>
              </div>
              <div className="o2-rows">
                {Array.from({ length: rows }, (_, i) => (
                  <div key={i} className="o2-row">
                    <div className="o2-f o2-name">
                      <label>Name</label>
                    </div>
                    <div className="o2-f o2-tel">
                      <label>Telefon</label>
                    </div>
                    <div className="o2-f o2-art">
                      <label>{full ? 'Artikel / Wunsch' : 'Artikel'}</label>
                    </div>
                    {full && (
                      <>
                        <div className="o2-f o2-time">
                          <label>Abholzeit</label>
                          <span className="o2-clock">____ : ____</span>
                        </div>
                        <div className="o2-f o2-chk">
                          <span className="o2-box" />
                          <label>bestellt</label>
                        </div>
                        <div className="o2-f o2-chk">
                          <span className="o2-box" />
                          <label>abgeholt</label>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      ))}
    </>
  );
}

function KwBoxes() {
  return (
    <div className="kw-wrap">
      <span className="kw">
        <b>KW</b>
        <i />
      </span>
      <span className="kw dates">
        <b>Woche</b>
        <i />
        <em>bis</em>
        <i />
      </span>
    </div>
  );
}

/* ---------- Seite ---------- */
export default function Baeckerliste() {
  const { items, setItems, error } = useSharedItems();
  if (!items) return <div className="loading">{error || 'Liste wird geladen …'}</div>;
  return <BaeckerlisteSeite items={items} setItems={setItems} error={error} />;
}

function BaeckerlisteSeite({ items, setItems, error }) {
  const [query, setQuery] = useState('');
  const [dialog, setDialog] = useState(null); // null | { item: Artikel | null }
  const [askDelete, setAskDelete] = useState(null); // id des Artikels, der geloescht werden soll
  const [scan, setScan] = useState(null); // Artikel fuer die grosse Scan-Ansicht
  const [printOpen, setPrintOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [po, setPo] = useState(() => ({ ...DEFAULT_PRINT, ...storage.get('printOpts', {}) }));
  useScrollLock(Boolean(scan));
  const setPrintOpts = (next) => {
    setPo(next);
    storage.set('printOpts', next);
  };


  const onEdit = useCallback((item) => setDialog({ item }), []);
  const onScan = useCallback((item) => setScan(item), []);

  /* Artikel speichern / loeschen */
  const saveItem = (data) => {
    setItems((prev) => {
      if (!data.id) {
        const item = { ...data, id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), custom: true };
        return [...prev, item];
      }
      const old = prev.find((it) => it.id === data.id);
      return prev.map((it) => (it.id === data.id ? { ...old, ...data } : it));
    });
    setDialog(null);
  };
  const deleteItem = (id) => setAskDelete(id);
  const doDelete = () => {
    const id = askDelete;
    setItems((prev) => prev.filter((it) => it.id !== id));
    setAskDelete(null);
    setDialog(null);
  };
  const applyImport = ({ add, change, remove }) => {
    setItems((prev) => {
      const rm = new Set(remove);
      const patches = new Map(change.map((c) => [c.id, c.patch]));
      // Stern (neu) nur fuer die Artikel des letzten Imports: alte Sterne werden entfernt
      const kept = prev
        .filter((it) => !rm.has(it.id))
        .map((it) => ({ ...(patches.has(it.id) ? { ...it, ...patches.get(it.id) } : it), neu: false }));
      const stamp = Date.now().toString(36);
      return [...kept, ...add.map((a, i) => ({ ...a, id: 'i' + stamp + i, neu: true }))];
    });
    setImportOpen(false);
  };

  /* Suche */
  const q = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      (findCentral(items), sortItems(items)).filter(
        (it) =>
          !q ||
          it.name.toLowerCase().includes(q) ||
          it.nr.includes(q) ||
          it.ean.includes(q) ||
          it.group.toLowerCase().includes(q) ||
          it.supplier.toLowerCase().includes(q)
      ),
    [items, q]
  );

  /* Baecker-Bloecke: Firma -> (Unter-Baecker +) Produktgruppe -> Artikel */
  const blocks = useMemo(() => {
    const list = [];
    visible.forEach((it) => {
      const sup = supOf(it);
      const key = companyOf(sup);
      let b = list[list.length - 1];
      if (!b || b.key !== key) {
        b = { key, suppliers: new Set(), groups: [], count: 0 };
        list.push(b);
      }
      b.suppliers.add(sup);
      let g = b.groups[b.groups.length - 1];
      if (!g || g.group !== it.group || g.supplier !== sup) {
        g = { group: it.group, supplier: sup, items: [] };
        b.groups.push(g);
      }
      g.items.push(it);
      b.count += 1;
    });
    list.forEach((b) => {
      b.multi = b.suppliers.size > 1;
      b.title = b.multi ? cleanName(b.key) : cleanName(subOf([...b.suppliers][0]));
    });
    return list;
  }, [visible]);

  const isOn = (it) => it.print !== false;
  const printed = (b) => !po.offSuppliers.includes(b.key) && b.groups.some((g) => g.items.some(isOn));
  const firstPrinted = blocks.findIndex(printed);
  const pcols = printCols(po); // sichtbare Druckspalten
  // Zeilenhoehe + welche Baecker auf einer neuen Seite beginnen (Kleine teilen sich eine Seite)
  const plan = useMemo(
    () =>
      planPrint(
        blocks.filter(printed).map((b) => ({ key: b.key, counts: sectionsOf(b).map((g) => g.items.filter(isOn).length) })),
        po.barcode
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [blocks, po]
  );
  // an welchem Artikel steht die Seitenzahl? (jeweils der letzte gedruckte Artikel einer Seite)
  const pgAt = {};
  {
    let prev = null;
    const mark = (at) => {
      if (prev && at) pgAt[prev] = { at, total: plan.pages, rh: plan.rh };
    };
    blocks.forEach((b, bi) => {
      const show = printed(b);
      if (!show) return;
      sectionsOf(b).forEach((sec, si) => {
        if (si === 0 && plan.newPage[b.key] && bi !== firstPrinted) mark(plan.ends['B|' + b.key]);
        if (plan.breaks[b.key + '|' + si + '|0']) mark(plan.ends[b.key + '|' + si + '|0']);
        let k = 0;
        sec.items.forEach((it) => {
          if (!isOn(it)) return;
          const key = b.key + '|' + si + '|' + k;
          if (plan.breaks[key] && k > 0) mark(plan.ends[key]);
          k += 1;
          prev = it.id;
        });
      });
    });
    mark(plan.last);
  }
  const supplierInfo = useMemo(() => {
    const m = [];
    sortItems(items).forEach((it) => {
      const sup = supOf(it);
      const key = companyOf(sup);
      const hit = m.find((x) => x.name === key);
      if (hit) {
        hit.count += 1;
        hit.suppliers.add(sup);
      } else m.push({ name: key, count: 1, suppliers: new Set([sup]) });
    });
    return m.map((x) => ({ name: x.name, label: x.suppliers.size > 1 ? x.name : [...x.suppliers][0], count: x.count }));
  }, [items]);

  const togglePrint = useCallback(
    (id) => setItems((prev) => prev.map((it) => (it.id === id ? { ...it, print: it.print === false } : it))),
    []
  );
  const allOn = visible.length > 0 && visible.every((it) => it.print !== false);
  const setAllPrint = (on) => {
    const ids = new Set(visible.map((it) => it.id));
    setItems((prev) => prev.map((it) => (ids.has(it.id) ? { ...it, print: on } : it)));
  };
  const excluded = items.filter((it) => it.print === false).length;
  const clearExcluded = () => setItems((prev) => prev.map((it) => (it.print === false ? { ...it, print: true } : it)));

  const setPrintMany = useCallback((ids, on) => {
    const set = new Set(ids);
    setItems((prev) => prev.map((it) => (set.has(it.id) ? { ...it, print: on } : it)));
  }, []);
  // Spalten: BioBackHaus | Zeit fuer Brot | Maerkisches Landbrot ueber Beumer & Lutum | Sonstiges ganz rechts
  const boardCols = useMemo(() => {
    const at = (r) => blocks.filter((b) => bakerRank(b.key) === r);
    return [at(0), at(1), [...at(2), ...at(3)], blocks.filter((b) => bakerRank(b.key) >= BAKER_ORDER.length)].filter((c) => c.length > 0);
  }, [blocks]);

  const doPrint = () => {
    setPrintOpen(false);
    setTimeout(() => window.print(), 120);
  };

  return (
    <div className={'page' + (po.barcode ? '' : ' po-noean') + (po.days ? '' : ' po-nodays')}>
      {error && <div className="im-error no-print" style={{ marginBottom: 12 }}>{error}</div>}
      <div className="toolbar no-print">
        <div className="toolbar-title">
          <h1>Bäckerliste</h1>
          <div className="muted">
            {visible.length === items.length ? `${items.length} Artikel` : `${visible.length} von ${items.length} Artikeln`}
            {excluded > 0 && ` · ${excluded} ohne Druck`}
          </div>
        </div>

        <div className="toolbar-tools">
          <input
            className="search"
            type="search"
            placeholder="Suchen: Name, Art.-Nr., EAN …"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="button" className="btn primary" onClick={() => setDialog({ item: null })}>
            + Artikel
          </button>
          <button type="button" className="btn" onClick={() => setImportOpen(true)}>
            PDF importieren
          </button>
          <button type="button" className="btn" onClick={() => setPrintOpen(true)}>
            Drucken
          </button>
        </div>
      </div>

      <div className="legend no-print">
        <span><b>VF</b> Tage verkaufsfähig</span>
        <span><b>VE</b> Bestelleinheit</span>
        <span><b>R</b> Retoure</span>
        <span><b>★</b> neu beim letzten PDF-Import</span>
        <span><b>✓</b> Haken = wird mitgedruckt</span>
        <span><b>✎</b> Artikel bearbeiten</span>
        <span><b className="leg-one">orange VF</b> = nur 1 Verkaufstag (wird nicht gezogen)</span>
        <span>Beim Drucken kommen Ziehen und Abschrift (Mo–Sa) dazu.</span>
      </div>

      <div className="board no-print">
        {boardCols.length > 0 && (
          <div className="b-grid">
            {boardCols.map((col, i) => (
              <div className="b-col" key={i}>
                {col.map((b) => (
                  <BoardCard
                    key={b.key}
                    block={b}
                    rest={bakerRank(b.key) >= BAKER_ORDER.length}
                    onEdit={onEdit}
                    onScan={onScan}
                    onTogglePrint={togglePrint}
                    onTogglePrintMany={setPrintMany}
                  />
                ))}
              </div>
            ))}
          </div>
        )}
        {visible.length === 0 && (
          <div className="empty">{items.length ? 'Nichts gefunden.' : 'Noch keine Artikel. Lade oben die Backliste als PDF hoch („PDF importieren").'}</div>
        )}
      </div>

      <div className="table-wrap print-table">
        {/* Titel, Legende, KW: nur oben auf der ersten Seite */}
        <div className="print-only print-top">
          <div className="print-head">
            <div className="ph-left p-legend">
              <span className="print-note">
                <i className="lg lg-z" /> Ziehen
              </span>
              <span className="print-note">
                <i className="lg lg-r" /> Retoure
              </span>
              <span className="print-note">
                <i className="lg lg-one">1</i> nur 1 Tag, nie ziehen
              </span>
              <span className="print-note">
                <i className="lg lg-empty" /> kein Feld = nicht ziehen (Mo erst ab 3 Tagen)
              </span>
              <span className="print-note">
                <b>VF</b> Tage verkaufsfähig · <b>VE</b> Bestelleinheit
              </span>
            </div>
            <strong className="print-title">Bäckerliste</strong>
            <KwBoxes />
          </div>
        </div>
        <table className="list" data-pages={plan.pages} data-rh={plan.rh} style={{ '--rh': plan.rh + 'mm' }}>
          <thead>
            <tr className="cols-row">
              <th rowSpan={2} className="c-nr">Art.-Nr.</th>
              <th rowSpan={2} className="print-col c-gs" />
              <th rowSpan={2} className="print-col c-ean-l">EAN</th>
              <th rowSpan={2} className="print-col c-gs" />
              <th rowSpan={2} className="print-col c-vel">VE</th>
              <th rowSpan={2} className="print-col c-gs" />
              <th rowSpan={2} className="c-name">Artikel</th>
              <th rowSpan={2} className="print-col c-gs" />
              <th rowSpan={2} className="c-num c-vf">VF</th>
              {DAYS.map((d) => (
                <Fragment key={d.key}>
                  <th rowSpan={2} className="print-col c-gap" />
                  <th colSpan={3} className="print-col day">
                    {d.label}
                  </th>
                </Fragment>
              ))}
            </tr>
            <tr className="print-row sub-row">
              {DAYS.map((d) => (
                <Fragment key={d.key}>
                  <th className="sub z">Ziehen</th>
                  <th className="sub gs c-gsd" />
                  <th className="sub a">Abschrift</th>
                </Fragment>
              ))}
            </tr>
          </thead>
          {blocks.map((b, bi) => {
            let n = 0;
            const show = printed(b);
            const base = 'baker acc-' + Math.min(bakerRank(b.key), 4) + (show ? '' : ' hide-print');
            return sectionsOf(b).map((sec, si) => {
              // feste Seitenumbrueche aus der Druckplanung (Index = gedruckte Artikel im Abschnitt)
              let k = 0;
              const row = (it) => {
                const key = b.key + '|' + si + '|' + k;
                const brk = !!(show && isOn(it) && plan.breaks[key] && k > 0);
                if (isOn(it)) k += 1;
                return (
                  <Row
                    key={it.id}
                    item={it}
                    onEdit={onEdit}
                    onScan={onScan}
                    onTogglePrint={togglePrint}
                    alt={isOn(it) ? n++ % 2 === 1 : false}
                    brk={brk}
                    pg={show ? pgAt[it.id] : undefined}
                    days={po.days}
                  />
                );
              };
              const headBreak = show && plan.breaks[b.key + '|' + si + '|0'];
              // Kopf eines Abschnitts (Gruppenzeile + erster gedruckter Artikel) wird nie getrennt,
              // damit "BROT" nicht allein unten auf einer Seite steht
              const firstOn = sec.items.findIndex(isOn);
              const cut = firstOn < 0 ? sec.items.length : firstOn + 1;
              const first = si === 0;
              return (
                <Fragment key={b.key + '|' + sec.key}>
                  <tbody
                    className={base + ' sec-head' + (first && show && plan.newPage[b.key] && bi !== firstPrinted ? ' bk-new' : '') + (headBreak ? ' pg-break' : '')}
                  >
                    {first && show && plan.newPage[b.key] === false && (
                      <tr className="baker-gap">
                        <td colSpan={pcols} />
                      </tr>
                    )}
                    {first && <SpanRow className="grp" text={b.title} count={b.count} span={pcols} />}
                    <SpanRow
                      className={'sup' + (sec.kind ? ' k-' + sec.kind : '') + (sec.items.some(isOn) ? '' : ' hide-print')}
                      text={sec.label}
                      kind={sec.kind}
                      leftSpan={po.barcode ? 9 : 7}
                    />
                    {sec.items.slice(0, cut).map(row)}
                  </tbody>
                  {cut < sec.items.length && <tbody className={base}>{sec.items.slice(cut).map(row)}</tbody>}
                </Fragment>
              );
            });
          })}
        </table>
        {visible.length === 0 && (
          <div className="empty">{items.length ? 'Nichts gefunden.' : 'Noch keine Artikel. Lade oben die Backliste als PDF hoch („PDF importieren").'}</div>
        )}
      </div>

      {po.orders && <OrderSheet title="Kundenbestellungen" rows={ORDER_ROWS} full />}
      {po.standing && <OrderSheet title="Dauerbestellungen" rows={STANDING_ROWS} />}

      {importOpen && <ImportDialog items={items} onApply={applyImport} onClose={() => setImportOpen(false)} />}
      {printOpen && (
        <PrintDialog
          opts={po}
          suppliers={supplierInfo}
          onChange={setPrintOpts}
          onPrint={doPrint}
          excluded={excluded}
          onClearExcluded={clearExcluded}
          onClose={() => setPrintOpen(false)}
        />
      )}

      {scan && (
        <div className="overlay no-print" onMouseDown={(e) => e.target === e.currentTarget && setScan(null)}>
          <div className="dialog scan-dialog">
            <div className="scan-name">{scan.name}</div>
            <div className="scan-nr">Art.-Nr. {scan.nr}</div>
            <Barcode code={scan.ean} className="scan-code" />
            <div className="dialog-actions">
              <button type="button" className="btn primary" onClick={() => setScan(null)}>
                Schließen
              </button>
            </div>
          </div>
        </div>
      )}

      {askDelete && (
        <Confirm
          title="Artikel löschen?"
          text={(items.find((it) => it.id === askDelete) || {}).name}
          okLabel="Löschen"
          danger
          onOk={doDelete}
          onCancel={() => setAskDelete(null)}
        />
      )}
      {dialog && <ItemDialog initial={dialog.item} items={items} onSave={saveItem} onDelete={deleteItem} onClose={() => setDialog(null)} onScan={(it) => { setDialog(null); setScan(it); }} />}
    </div>
  );
}
