import { useEffect, useMemo, useRef, useState } from 'react';
import { useScrollLock } from '../lib/useScrollLock.js';
import { diffLists, FIELD_LABELS } from '../lib/parseBacklist.js';
import { readBacklistPdf } from '../lib/readPdf.js';
import { subOf } from '../data/groups.js';
import Tick from './Tick.jsx';

const show = (field, v) => {
  if (field === 'retoure') return v ? 'Ja' : 'Nein';
  if (field === 'supplier') return v ? subOf(v) : '–';
  return v === '' || v == null ? '–' : String(v);
};

const makeCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

function Check({ on, onChange, label }) {
  return (
    <label className="pick" title={label}>
      <input type="checkbox" checked={on} onChange={onChange} />
      <Tick />
    </label>
  );
}

// PDF der Bestellliste hochladen -> Unterschiede zur vorhandenen Liste anzeigen -> ausgewaehlte uebernehmen.
export default function ImportDialog({ items, onApply, onClose }) {
  useScrollLock(true);
  const fileRef = useRef(null);
  const [phase, setPhase] = useState('pick'); // pick | busy | result | error
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [res, setRes] = useState(null);
  const [drag, setDrag] = useState(false);
  const [selAdd, setSelAdd] = useState(new Set());
  const [selChg, setSelChg] = useState(new Set());
  const [selRem, setSelRem] = useState(new Set());

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const diff = useMemo(() => (res ? diffLists(items, res.items) : null), [res, items]);

  const readFile = async (file) => {
    if (!file) return;
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
      setError('Bitte eine PDF-Datei auswählen.');
      setPhase('error');
      return;
    }
    setPhase('busy');
    setStatus('PDF wird gelesen …');
    try {
      const { loadPdfjs } = await import('../lib/pdfjsLoader.js'); // erst jetzt laden
      const pdfjs = await loadPdfjs();
      const data = new Uint8Array(await file.arrayBuffer());
      const r = await readBacklistPdf(data, pdfjs, makeCanvas, setStatus);
      const d = diffLists(items, r.items);
      setRes(r);
      setSelAdd(new Set(d.added.map((a) => a.nr)));
      setSelChg(new Set(d.changed.map((c) => c.old.id)));
      setSelRem(new Set()); // Loeschen nie vorausgewaehlt
      setPhase('result');
    } catch (e) {
      console.error(e);
      setError(
        /dynamically imported|Failed to fetch|pdfjs-dist|Importing a module/i.test(String(e && e.message))
          ? 'Das PDF-Paket fehlt noch. Bitte im Projektordner „npm install“ ausführen und „npm run dev“ neu starten.'
          : e && e.message ? e.message : 'Die Datei konnte nicht gelesen werden.'
      );
      setPhase('error');
    }
  };

  const toggle = (set, setSet, key) => {
    const next = new Set(set);
    next.has(key) ? next.delete(key) : next.add(key);
    setSet(next);
  };
  const setAll = (setSet, keys, on) => setSet(new Set(on ? keys : []));

  const total = selAdd.size + selChg.size + selRem.size;
  const apply = () => {
    onApply({
      add: diff.added.filter((a) => selAdd.has(a.nr)),
      change: diff.changed
        .filter((c) => selChg.has(c.old.id))
        .map((c) => ({ id: c.old.id, patch: Object.fromEntries(c.fields.map((f) => [f.field, f.to])) })),
      remove: diff.removed.filter((r) => selRem.has(r.id)).map((r) => r.id),
    });
  };

  const nothing = diff && !diff.added.length && !diff.changed.length && !diff.removed.length;

  const Head = ({ title, count, keys, sel, setSel }) => (
    <div className="im-head">
      <h3>
        {title} <em>{count}</em>
      </h3>
      <span className="pd-quick">
        <button type="button" className="link" onClick={() => setAll(setSel, keys, true)}>Alle</button>
        <button type="button" className="link" onClick={() => setAll(setSel, keys, false)}>Keine</button>
      </span>
    </div>
  );

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog import-dialog">
        <div className="im-top">
          <h2>Liste aus PDF importieren</h2>
          <button type="button" className="id-close" onClick={onClose} aria-label="Schließen">✕</button>
        </div>

        {(phase === 'pick' || phase === 'error') && (
          <>
            <p className="muted">
              Lade die neue „Bestellliste Backtheke“ als PDF hoch. Du siehst danach, was neu ist und was sich geändert hat, und
              wählst selbst aus, was übernommen wird. Es wird nichts hochgeladen, die Datei bleibt auf diesem Gerät.
            </p>
            <div
              className={'im-drop' + (drag ? ' on' : '')}
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); readFile(e.dataTransfer.files[0]); }}
            >
              <div className="im-drop-title">PDF hierher ziehen</div>
              <div className="muted">oder</div>
              <button type="button" className="btn primary" onClick={() => fileRef.current && fileRef.current.click()}>
                PDF auswählen
              </button>
              <input ref={fileRef} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => readFile(e.target.files[0])} />
            </div>
            {phase === 'error' && <div className="im-error">{error}</div>}
          </>
        )}

        {phase === 'busy' && (
          <div className="im-busy">
            <div className="im-spin" aria-hidden="true" />
            <div>{status}</div>
          </div>
        )}

        {phase === 'result' && diff && (
          <>
            <p className="muted">
              Liste vom <b>{res.stand || 'unbekannt'}</b>
              {res.filiale ? <> · Filiale {res.filiale}</> : null} · {res.items.length} Artikel gelesen
            </p>
            <div className="im-chips">
              <span className="im-chip add"><b>{diff.added.length}</b> neu</span>
              <span className="im-chip chg"><b>{diff.changed.length}</b> geändert</span>
              <span className="im-chip rem"><b>{diff.removed.length}</b> nicht mehr in der Liste</span>
              <span className="im-chip"><b>{diff.same}</b> unverändert</span>
            </div>

            <div className="im-scroll">
              {nothing && <div className="im-empty">Alles ist schon aktuell. Es gibt keine Unterschiede.</div>}

              {diff.added.length > 0 && (
                <section>
                  <Head title="Neue Artikel" count={diff.added.length} keys={diff.added.map((a) => a.nr)} sel={selAdd} setSel={setSelAdd} />
                  {diff.added.map((a) => (
                    <div key={a.nr} className="im-row">
                      <Check on={selAdd.has(a.nr)} onChange={() => toggle(selAdd, setSelAdd, a.nr)} label="Übernehmen" />
                      <div className="im-main">
                        <div className="im-name">{a.name}{a.retoure && <span className="r-badge">R</span>}</div>
                        <div className="im-sub">{a.nr} · {subOf(a.supplier)} · {a.group} · VF {a.vf || '–'} · VE {a.ve || '–'}</div>
                      </div>
                    </div>
                  ))}
                </section>
              )}

              {diff.changed.length > 0 && (
                <section>
                  <Head title="Geänderte Artikel" count={diff.changed.length} keys={diff.changed.map((c) => c.old.id)} sel={selChg} setSel={setSelChg} />
                  {diff.changed.map((c) => (
                    <div key={c.old.id} className="im-row">
                      <Check on={selChg.has(c.old.id)} onChange={() => toggle(selChg, setSelChg, c.old.id)} label="Änderung übernehmen" />
                      <div className="im-main">
                        <div className="im-name">{c.old.name}</div>
                        <div className="im-sub">{c.old.nr} · {subOf(c.old.supplier)}</div>
                        <div className="im-fields">
                          {c.fields.map((f) => (
                            <div key={f.field} className="im-field">
                              <span className="im-fl">{FIELD_LABELS[f.field]}</span>
                              <span className="im-from">{show(f.field, f.from)}</span>
                              <span className="im-arrow">→</span>
                              <span className="im-to">{show(f.field, f.to)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </section>
              )}

              {diff.removed.length > 0 && (
                <section>
                  <Head title="Nicht mehr in der neuen Liste" count={diff.removed.length} keys={diff.removed.map((r) => r.id)} sel={selRem} setSel={setSelRem} />
                  <p className="muted im-hint">Mit Haken werden sie aus deiner Liste gelöscht. Standardmäßig bleiben sie erhalten.</p>
                  {diff.removed.map((r) => (
                    <div key={r.id} className="im-row">
                      <Check on={selRem.has(r.id)} onChange={() => toggle(selRem, setSelRem, r.id)} label="Löschen" />
                      <div className="im-main">
                        <div className="im-name">{r.name}</div>
                        <div className="im-sub">{r.nr} · {subOf(r.supplier)} · {r.group}</div>
                      </div>
                    </div>
                  ))}
                </section>
              )}

              {res.warnings.length > 0 && (
                <div className="im-warn">
                  <b>Hinweise ({res.warnings.length})</b>
                  {res.warnings.slice(0, 6).map((w) => <div key={w}>{w}</div>)}
                </div>
              )}
            </div>
            {diff.customKept > 0 && <p className="muted im-hint">{diff.customKept} selbst angelegte Artikel bleiben immer erhalten.</p>}

            <div className="dialog-actions">
              <button type="button" className="btn" onClick={() => { setRes(null); setPhase('pick'); }}>Andere Datei</button>
              <span style={{ flex: 1 }} />
              <button type="button" className="btn" onClick={onClose}>Abbrechen</button>
              <button type="button" className="btn primary" disabled={total === 0} onClick={apply}>
                {total === 0 ? 'Nichts ausgewählt' : `${total} ${total === 1 ? 'Änderung' : 'Änderungen'} übernehmen`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
