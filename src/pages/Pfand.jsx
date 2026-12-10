import { useCallback, useMemo, useRef, useState } from 'react';
import { useSharedPfand } from '../lib/useSharedPfand.js';
import PfandDialog from '../components/PfandDialog.jsx';
import PfandCount from '../components/PfandCount.jsx';
import Confirm from '../components/Confirm.jsx';

// Preise: 2.4 -> "2,40 €"
export const euro = (v) =>
  v === undefined || v === null || v === '' || Number.isNaN(Number(v))
    ? ''
    : Number(v).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';

const norm = (s) => String(s || '').toLowerCase();

// Gruppen in der Reihenfolge der Liste (kleinste "order" zuerst), darin nach "order"
function groupsOf(list) {
  const map = new Map();
  for (const it of [...list].sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999) || norm(a.name).localeCompare(norm(b.name)))) {
    const g = it.group || 'Ohne Gruppe';
    if (!map.has(g)) map.set(g, []);
    map.get(g).push(it);
  }
  return [...map.entries()].map(([name, items]) => ({ name, items }));
}

function Nr({ label, nr, preis, wide }) {
  if (!nr && (preis === undefined || preis === null)) return <span className="pf-slot empty" />;
  return (
    <span className={'pf-slot' + (wide ? ' wide' : '')}>
      <small>{label}</small>
      <b>{nr || '–'}</b>
      <em>{euro(preis)}</em>
    </span>
  );
}

function PfandRow({ item, onEdit }) {
  const single = !item.nrLeer && (item.preisLeer === undefined || item.preisLeer === null);
  return (
    <div className="pf-row">
      <span className="pf-name">
        <span className="pf-name-text">{item.name}</span>
        {item.menge && <span className="pf-menge">{item.menge}</span>}
      </span>
      {single ? (
        <Nr label="Pfand" nr={item.nrVoll} preis={item.preisVoll} wide />
      ) : (
        <>
          <Nr label="Voll" nr={item.nrVoll} preis={item.preisVoll} />
          <Nr label="Leer" nr={item.nrLeer} preis={item.preisLeer} />
        </>
      )}
      <button type="button" className="b-edit" onClick={() => onEdit(item)} title="Bearbeiten" aria-label={`${item.name} bearbeiten`}>
        ✎
      </button>
    </div>
  );
}

export default function Pfand() {
  const { items, error, save, remove, importAll } = useSharedPfand();
  const [query, setQuery] = useState('');
  const [dialog, setDialog] = useState(null); // null | { item }
  const [counting, setCounting] = useState(false);
  const [askDelete, setAskDelete] = useState(null); // id des Artikels, der geloescht werden soll
  const fileRef = useRef(null);
  const [importMsg, setImportMsg] = useState('');

  const visible = useMemo(() => {
    if (!items) return [];
    const q = norm(query).trim();
    if (!q) return items;
    const qd = q.replace(/\s+/g, '');
    return items.filter(
      (it) =>
        norm(it.name).includes(q) ||
        norm(it.group).includes(q) ||
        norm(it.menge).includes(q) ||
        norm(it.nrVoll).replace(/\s+/g, '').includes(qd) ||
        norm(it.nrLeer).replace(/\s+/g, '').includes(qd)
    );
  }, [items, query]);

  const groups = useMemo(() => groupsOf(visible), [visible]);
  const allGroups = useMemo(() => groupsOf(items || []).map((g) => g.name), [items]);
  // Druck: Gruppen auf zwei Tabellen nebeneinander verteilen (passt auf ein Blatt).
  // Notfalls wird eine Gruppe geteilt, rechts steht sie dann mit "(Forts.)".
  const printCols = useMemo(() => {
    const all = groupsOf(items || []);
    const total = all.reduce((n, g) => n + g.items.length + 1, 0);
    const half = Math.ceil(total / 2);
    const left = [];
    const right = [];
    let n = 0;
    for (const g of all) {
      const need = 1 + g.items.length;
      if (!right.length && n + need <= half) {
        left.push(g);
        n += need;
      } else if (!right.length && half - n >= 3) {
        const k = half - n - 1; // so viele Artikel passen links noch hin
        left.push({ name: g.name, items: g.items.slice(0, k) });
        right.push({ name: g.name, cont: true, items: g.items.slice(k) });
      } else {
        right.push(g);
      }
    }
    return [left, right].filter((c) => c.length);
  }, [items]);

  // Karten auf zwei Spalten verteilen (ungefaehr gleich hoch)
  const cols = useMemo(() => {
    const c = [[], []];
    const h = [0, 0];
    for (const g of groups) {
      const i = h[0] <= h[1] ? 0 : 1;
      c[i].push(g);
      h[i] += g.items.length + 2;
    }
    return c.filter((x) => x.length);
  }, [groups]);

  const onEdit = useCallback((item) => setDialog({ item }), []);

  const onSave = (data) => {
    const old = data.id ? items.find((it) => it.id === data.id) : null;
    const order = old?.order ?? Math.max(0, ...items.filter((it) => it.group === data.group).map((it) => it.order || 0)) + 0.5;
    save({ ...data, order });
    setDialog(null);
  };
  const onDelete = (id) => setAskDelete(id);
  const doDelete = () => {
    remove(askDelete);
    setAskDelete(null);
    setDialog(null);
  };

  const onFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const obj = JSON.parse(await file.text());
      const n = Object.keys(obj).length;
      if (!n || typeof obj !== 'object') throw new Error('leer');
      await importAll(obj);
      setImportMsg(`${n} Pfand-Artikel geladen.`);
    } catch {
      setImportMsg('Die Datei konnte nicht gelesen werden (Pfandliste.json erwartet).');
    }
  };

  if (!items) return <div className="loading">{error || 'Pfandliste wird geladen …'}</div>;

  return (
    <div className="page pfand-page">
      {error && <div className="im-error no-print" style={{ marginBottom: 12 }}>{error}</div>}
      <div className="toolbar no-print">
        <div className="toolbar-title">
          <h1>Pfand</h1>
          <div className="muted">{visible.length === items.length ? `${items.length} Artikel` : `${visible.length} von ${items.length} Artikeln`}</div>
        </div>
        <div className="toolbar-tools">
          <input
            className="search"
            type="search"
            placeholder="Suchen: Name, Art.-Nr., Gruppe …"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="button" className="btn primary" onClick={() => setCounting(true)} disabled={!items.length}>
            Pfand zählen
          </button>
          <button type="button" className="btn" onClick={() => setDialog({ item: null })}>
            + Pfand-Artikel
          </button>
          <button type="button" className="btn" onClick={() => window.print()} disabled={!items.length}>
            Drucken
          </button>
        </div>
      </div>

      <div className="legend no-print">
        <span><b>Voll</b> Art.-Nr. und Pfand für den vollen Kasten</span>
        <span><b>Leer</b> Art.-Nr. und Pfand für den leeren Kasten</span>
        <span><b>✎</b> bearbeiten</span>
      </div>

      <div className="board no-print">
        {cols.length > 0 && (
          <div className="pf-grid">
            {cols.map((col, i) => (
              <div className="b-col" key={i}>
                {col.map((g) => (
                  <section key={g.name} className={'b-card pf-card acc-' + (allGroups.indexOf(g.name) % 5)}>
                    <header className="b-head">
                      <h3>{g.name}</h3>
                      <span className="span-count">{g.items.length}</span>
                    </header>
                    <div className="pf-list">
                      {g.items.map((it) => (
                        <PfandRow key={it.id} item={it} onEdit={onEdit} />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            ))}
          </div>
        )}
        {visible.length === 0 &&
          (items.length ? (
            <div className="empty">Nichts gefunden.</div>
          ) : (
            <div className="empty pf-empty">
              <p>Noch keine Pfand-Artikel. Lade einmalig die Startliste (Pfandliste.json) oder lege Artikel mit „+ Pfand-Artikel“ an.</p>
              <button type="button" className="btn primary" onClick={() => fileRef.current && fileRef.current.click()}>
                Startliste laden
              </button>
              <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={onFile} />
              {importMsg && <p className="muted">{importMsg}</p>}
            </div>
          ))}
      </div>

      {/* ---------- Druck ---------- */}
      <div className="print-only pf-print">
        <div className="pf-p-head">
          <div>
            <strong className="pf-p-title">Pfand</strong>
            <span className="pf-p-sub">Anzahl der vollen und leeren Kästen eintragen</span>
          </div>
          <div className="pf-p-boxes">
            <span className="kw">
              <b>Datum</b>
              <i />
            </span>
            <span className="kw">
              <b>Name</b>
              <i />
            </span>
          </div>
        </div>
        <div className="pf-p-cols">
          {printCols.map((col, ci) => (
            <table className="pf-table" key={ci}>
              <colgroup>
                <col />
                <col className="pt-gap" />
                <col className="pt-nr" />
                <col className="pt-cnt" />
                <col className="pt-gap" />
                <col className="pt-nr" />
                <col className="pt-cnt" />
              </colgroup>
              <thead>
                <tr>
                  <th className="pt-name" rowSpan={2}>Artikel</th>
                  <th className="pt-gap" rowSpan={2} />
                  <th className="pt-side voll" colSpan={2}>Voll</th>
                  <th className="pt-gap" rowSpan={2} />
                  <th className="pt-side leer" colSpan={2}>Leer</th>
                </tr>
                <tr className="pt-sub">
                  <th className="v">Art.-Nr.</th>
                  <th className="v">Anzahl</th>
                  <th className="l">Art.-Nr.</th>
                  <th className="l">Anzahl</th>
                </tr>
              </thead>
              {col.map((g) => (
                <tbody key={g.name + (g.cont ? '+' : '')} className={'pt-group acc-' + (allGroups.indexOf(g.name) % 5)}>
                  <tr className="pt-band">
                    <td colSpan={7}>
                      <span>{g.cont ? g.name + ' (Forts.)' : g.name}</span>
                    </td>
                  </tr>
                  {g.items.map((it, i) => {
                    const single = !it.nrLeer;
                    return (
                      <tr key={it.id} className={'pt-row' + (i % 2 ? ' alt' : '')}>
                        <td className="pt-name">
                          <div className="pt-nm">
                            <span className="pt-n">{it.name}</span>
                            {it.menge && <span className="pt-m">{it.menge}</span>}
                          </div>
                        </td>
                        <td className="pt-gap" />
                        <td className="pt-nr v">{it.nrVoll || ''}</td>
                        <td className="pt-cnt v" />
                        <td className="pt-gap" />
                        {single ? (
                          <td className="pt-none" colSpan={2} />
                        ) : (
                          <>
                            <td className="pt-nr l">{it.nrLeer}</td>
                            <td className="pt-cnt l" />
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              ))}
            </table>
          ))}
        </div>
      </div>

      {askDelete && (
        <Confirm
          title="Pfand-Artikel löschen?"
          text={(items.find((it) => it.id === askDelete) || {}).name}
          okLabel="Löschen"
          danger
          onOk={doDelete}
          onCancel={() => setAskDelete(null)}
        />
      )}
      {counting && <PfandCount groups={groupsOf(items)} onClose={() => setCounting(false)} />}
      {dialog && (
        <PfandDialog
          initial={dialog.item}
          groups={allGroups}
          onSave={onSave}
          onDelete={onDelete}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
