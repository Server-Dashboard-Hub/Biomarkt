import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useScrollLock } from '../lib/useScrollLock.js';
import { storage } from '../lib/storage.js';
import Confirm from './Confirm.jsx';

// Pfand zaehlen (fuers Handy gebaut): je Artikel voll/leer mit − und + oder selbst eintippen.
// "Fertig" zeigt alle Art.-Nr. mit Anzahl. Die Zaehlung bleibt nur auf diesem Geraet gespeichert,
// bis "Neu zählen" gedrueckt wird.
const KEY = 'pfandCount';

const clamp = (n) => Math.max(0, Math.min(999, Math.round(Number(n) || 0)));

// Name immer einzeilig: ist er zu lang, wird die Schrift so weit verkleinert, bis er passt
function FitName({ text }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const fit = () => {
      let size = 15;
      el.style.fontSize = size + 'px';
      while (el.scrollWidth > el.clientWidth + 0.5 && size > 11) {
        size -= 0.5;
        el.style.fontSize = size + 'px';
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text]);
  return (
    <b ref={ref} className="pc-fit">
      {text}
    </b>
  );
}

function Stepper({ value, onChange, kind, label }) {
  return (
    <div className={'pc-step ' + kind}>
      <button type="button" className="pc-btn" onClick={() => onChange(clamp(value - 1))} disabled={!value} aria-label={`${label} weniger`}>
        −
      </button>
      <input
        className={'pc-input' + (value ? ' has' : '')}
        type="number"
        inputMode="numeric"
        pattern="[0-9]*"
        min="0"
        value={value || ''}
        placeholder="0"
        onFocus={(e) => e.target.select()}
        onChange={(e) => onChange(clamp(e.target.value))}
        aria-label={`${label} Anzahl`}
      />
      <button type="button" className="pc-btn plus" onClick={() => onChange(clamp(value + 1))} aria-label={`${label} mehr`}>
        +
      </button>
    </div>
  );
}

export default function PfandCount({ groups, onClose }) {
  useScrollLock(true);
  const [counts, setCounts] = useState(() => storage.get(KEY, {}));
  const [done, setDone] = useState(false);
  const [query, setQuery] = useState('');
  const [ask, setAsk] = useState(false);

  useEffect(() => storage.set(KEY, counts), [counts]);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const get = (id, side) => (counts[id] && counts[id][side]) || 0;
  const set = (id, side, n) =>
    setCounts((prev) => {
      const cur = { ...(prev[id] || {}), [side]: n };
      if (!cur.voll) delete cur.voll;
      if (!cur.leer) delete cur.leer;
      const next = { ...prev, [id]: cur };
      if (!cur.voll && !cur.leer) delete next[id];
      return next;
    });

  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () =>
      groups
        .map((g) => ({
          ...g,
          items: g.items.filter(
            (it) =>
              !q ||
              it.name.toLowerCase().includes(q) ||
              String(it.nrVoll || '').replace(/\s/g, '').includes(q.replace(/\s/g, '')) ||
              String(it.nrLeer || '').replace(/\s/g, '').includes(q.replace(/\s/g, ''))
          ),
        }))
        .filter((g) => g.items.length),
    [groups, q]
  );

  // Ergebnis: jede Art.-Nr. mit Anzahl, in Listen-Reihenfolge
  const result = useMemo(() => {
    const voll = [];
    const leer = [];
    for (const g of groups)
      for (const it of g.items) {
        const c = counts[it.id];
        if (!c) continue;
        if (c.voll) voll.push({ id: it.id, nr: it.nrVoll, name: it.name, menge: it.menge, n: c.voll });
        if (c.leer && it.nrLeer) leer.push({ id: it.id, nr: it.nrLeer, name: it.name, menge: it.menge, n: c.leer });
      }
    return { voll, leer };
  }, [groups, counts]);
  const sum = (list) => list.reduce((a, r) => a + r.n, 0);
  const totalVoll = sum(result.voll);
  const totalLeer = sum(result.leer);

  const reset = () => {
    setCounts({});
    setDone(false);
    setAsk(false);
  };

  return (
    <div className="pc-screen" role="dialog" aria-modal="true" aria-label="Pfand zählen">
      <header className="pc-head">
        <button type="button" className="pc-back" onClick={done ? () => setDone(false) : onClose}>
          {done ? '‹ Zählen' : '✕'}
        </button>
        <div className="pc-title">
          <strong>{done ? 'Ergebnis' : 'Pfand zählen'}</strong>
          <span>
            <b className="v">{totalVoll}</b> voll · <b className="l">{totalLeer}</b> leer
          </span>
        </div>
        {done ? (
          <button type="button" className="pc-reset" onClick={() => setAsk(true)}>
            Neu zählen
          </button>
        ) : (
          <button type="button" className="pc-done" onClick={() => setDone(true)}>
            Fertig
          </button>
        )}
      </header>

      {!done && (
        <div className="pc-body">
          <input className="search pc-search" type="search" placeholder="Suchen: Name oder Art.-Nr." value={query} onChange={(e) => setQuery(e.target.value)} />
          {shown.map((g) => (
            <section key={g.name} className={'pc-group acc-' + (groups.findIndex((x) => x.name === g.name) % 5)}>
              <div className="pc-ghead">
                <h3>{g.name}</h3>
                <span className="v">Voll</span>
                <span className="l">Leer</span>
              </div>
              {g.items.map((it) => {
                const hasLeer = Boolean(it.nrLeer);
                const active = get(it.id, 'voll') || get(it.id, 'leer');
                return (
                  <div key={it.id} className={'pc-item' + (active ? ' active' : '')}>
                    <div className="pc-name">
                      <FitName text={it.name} />
                      {it.menge && <span>{it.menge}</span>}
                    </div>
                    <Stepper kind="v" label={it.name + ' voll'} value={get(it.id, 'voll')} onChange={(n) => set(it.id, 'voll', n)} />
                    {hasLeer ? (
                      <Stepper kind="l" label={it.name + ' leer'} value={get(it.id, 'leer')} onChange={(n) => set(it.id, 'leer', n)} />
                    ) : (
                      <span className="pc-step-none" />
                    )}
                  </div>
                );
              })}
            </section>
          ))}
          {shown.length === 0 && <div className="empty">Nichts gefunden.</div>}
          <button type="button" className="btn primary pc-done-big" onClick={() => setDone(true)}>
            Fertig – Ergebnis anzeigen
          </button>
        </div>
      )}

      {done && (
        <div className="pc-body">
          {result.voll.length + result.leer.length === 0 && <div className="empty">Noch nichts gezählt.</div>}
          {[
            ['Volle Kästen', 'v', result.voll, totalVoll],
            ['Leere Kästen', 'l', result.leer, totalLeer],
          ].map(
            ([title, kind, list, total]) =>
              list.length > 0 && (
                <section key={kind} className={'pc-res ' + kind}>
                  <h3>
                    {title}
                    <em>{total}</em>
                  </h3>
                  {list.map((r) => (
                    <div key={r.id + kind} className="pc-res-row">
                      <span className="pc-res-nr">{r.nr}</span>
                      <span className="pc-res-name">
                        {r.name}
                        {r.menge && <small>{r.menge}</small>}
                      </span>
                      <span className="pc-res-n">{r.n}×</span>
                    </div>
                  ))}
                </section>
              )
          )}
        </div>
      )}

      {ask && (
        <Confirm
          title="Neu zählen?"
          text="Alle gezählten Kästen auf diesem Handy werden gelöscht."
          okLabel="Löschen"
          danger
          onOk={reset}
          onCancel={() => setAsk(false)}
        />
      )}
    </div>
  );
}
