import { useEffect } from 'react';
import { useScrollLock } from '../lib/useScrollLock.js';

// Einstellungen fuer den Ausdruck. Standard: alles an.
export default function PrintDialog({ opts, suppliers, onChange, onPrint, onClose, excluded = 0, onClearExcluded }) {
  useScrollLock(true);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const isOn = (s) => !opts.offSuppliers.includes(s);
  const toggleSupplier = (s) =>
    onChange({ ...opts, offSuppliers: isOn(s) ? [...opts.offSuppliers, s] : opts.offSuppliers.filter((x) => x !== s) });
  const only = (s) => onChange({ ...opts, offSuppliers: suppliers.filter((x) => x.name !== s).map((x) => x.name) });
  const all = () => onChange({ ...opts, offSuppliers: [] });
  const none = () => onChange({ ...opts, offSuppliers: suppliers.map((x) => x.name) });
  const flag = (k) => (e) => onChange({ ...opts, [k]: e.target.checked });

  const selected = suppliers.filter((s) => isOn(s.name));
  const nothing = selected.length === 0 && !opts.orders && !opts.standing;

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog print-dialog">
        <h2>Drucken</h2>
        <p className="muted">Hier legst du fest, was auf Papier kommt. Standard ist alles.</p>

        <div className="pd-head">
          <h3>Bäcker (je Bäcker ein eigenes Blatt)</h3>
          <span className="pd-quick">
            <button type="button" className="link" onClick={all}>Alle</button>
            <button type="button" className="link" onClick={none}>Keine</button>
          </span>
        </div>
        <div className="pd-list">
          {suppliers.map((s) => (
            <div key={s.name} className="pd-row">
              <label className="check">
                <input type="checkbox" checked={isOn(s.name)} onChange={() => toggleSupplier(s.name)} />
                <span>
                  {s.label} <em>{s.count}</em>
                </span>
              </label>
              <button type="button" className="link" onClick={() => only(s.name)}>nur dieser</button>
            </div>
          ))}
        </div>

        {excluded > 0 && (
          <div className="pd-note">
            {excluded} {excluded === 1 ? 'Artikel ist' : 'Artikel sind'} per Haken vom Ausdruck ausgenommen.
            <button type="button" className="link" onClick={onClearExcluded}>alle wieder drucken</button>
          </div>
        )}

        <h3>Weitere Blätter</h3>
        <label className="check">
          <input type="checkbox" checked={opts.orders} onChange={flag('orders')} />
          <span>Kundenbestellungen pro Woche</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={!!opts.standing} onChange={flag('standing')} />
          <span>Dauerbestellungen (leeres Blatt zum Ausfüllen)</span>
        </label>

        <h3>Spalten</h3>
        <label className="check">
          <input type="checkbox" checked={opts.barcode} onChange={flag('barcode')} />
          <span>Barcode</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={opts.days} onChange={flag('days')} />
          <span>Abschrift und Ziehen (Mo–Sa)</span>
        </label>

        <div className="dialog-actions">
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>Abbrechen</button>
          <button type="button" className="btn primary" onClick={onPrint} disabled={nothing}>
            Drucken
          </button>
        </div>
      </div>
    </div>
  );
}
