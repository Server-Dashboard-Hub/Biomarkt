import { useEffect, useMemo, useState } from 'react';
import { parseEan } from '../lib/ean.js';
import { useScrollLock } from '../lib/useScrollLock.js';
import { GROUPS, companiesFrom, companyOf, subOf, suppliersFor, suppliersFrom } from '../data/groups.js';

const onlyNum = (v) => v.replace(/[^0-9,.]/g, '');

// Dialog zum Anlegen und Bearbeiten eines Artikels.
// Links die Felder, rechts die Auswahl (Produktgruppe, Baecker). Passt ohne Scrollen auf den Bildschirm.
export default function ItemDialog({ initial, items = [], onSave, onDelete, onClose, onScan }) {
  useScrollLock(true);
  const isEdit = Boolean(initial && initial.id);
  const [f, setF] = useState({
    name: initial?.name || '',
    nr: initial?.nr || '',
    ean: initial?.ean || '',
    group: initial?.group || '',
    supplier: initial?.supplier || '',
    ve: initial?.ve || '',
    vf: initial?.vf || '',
    retoure: Boolean(initial?.retoure),
    neu: Boolean(initial?.neu),
  });
  const [err, setErr] = useState('');

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const ean = parseEan(f.ean);

  const groupOptions = useMemo(() => (f.group && !GROUPS.includes(f.group) ? [...GROUPS, f.group] : GROUPS), [f.group]);

  const companies = useMemo(() => {
    const known = suppliersFrom(items);
    const all = f.supplier && !known.includes(f.supplier) ? [...known, f.supplier] : known;
    return companiesFrom(all);
  }, [f.supplier, items]);
  const company = f.supplier ? companyOf(f.supplier) : '';
  const current = companies.find((c) => c.key === company);
  const [pendingCompany, setPendingCompany] = useState('');
  const openCompany = companies.find((c) => c.key === (pendingCompany || company));

  const pickCompany = (c) => {
    if (c.suppliers.length === 1) {
      setPendingCompany('');
      setF((p) => ({ ...p, supplier: c.suppliers[0] }));
    } else {
      setPendingCompany(c.key);
      setF((p) => (companyOf(p.supplier || '') === c.key ? p : { ...p, supplier: '' }));
    }
  };

  const onGroup = (group) => {
    setF((p) => {
      const u = suppliersFor(group, items);
      const supplier = !p.supplier && u.length === 1 ? u[0] : p.supplier;
      return { ...p, group, supplier };
    });
  };

  const submit = (e) => {
    e.preventDefault();
    if (!f.name.trim()) return setErr('Bitte einen Artikelnamen eingeben.');
    if (!f.group) return setErr('Bitte eine Produktgruppe wählen.');
    if (!f.supplier) return setErr('Bitte einen Bäcker bzw. Lieferanten wählen.');
    if (!ean.ok) return setErr(ean.error);
    onSave({
      ...(isEdit ? { id: initial.id } : {}),
      name: f.name.trim(),
      nr: f.nr.trim(),
      ean: ean.full || '',
      group: f.group,
      supplier: f.supplier,
      ve: f.ve.trim(),
      vf: f.vf.trim(),
      retoure: f.retoure,
      neu: f.neu,
    });
  };

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="dialog item-dialog" onSubmit={submit}>
        <div className="id-head">
          <h2>{isEdit ? 'Artikel bearbeiten' : 'Artikel hinzufügen'}</h2>
          <button type="button" className="id-close" onClick={onClose} aria-label="Schließen">
            ✕
          </button>
        </div>

        <div className="id-grid">
          <div className="id-left">
            <label className="field">
              <span>Artikelname</span>
              <input value={f.name} onChange={set('name')} autoFocus placeholder="z. B. Dinkelbrötchen" />
            </label>
            <div className="row2">
              <label className="field">
                <span>Art.-Nr.</span>
                <input value={f.nr} onChange={set('nr')} inputMode="numeric" placeholder="6-stellig" />
              </label>
              <label className="field">
                <span>EAN (12 oder 13 Ziffern)</span>
                <input value={f.ean} onChange={set('ean')} inputMode="numeric" placeholder="2 00998 …" />
              </label>
            </div>
            {!ean.empty && (
              <div className={'hint ' + (ean.ok ? 'ok' : 'bad')}>
                {ean.ok ? (ean.added ? `Prüfziffer ergänzt: ${ean.full}` : `EAN gültig: ${ean.full}`) : ean.error}
              </div>
            )}
            <div className="row2">
              <label className="field">
                <span>VE (Bestelleinheit)</span>
                <input value={f.ve} onChange={(e) => setF((p) => ({ ...p, ve: onlyNum(e.target.value) }))} inputMode="decimal" placeholder="z. B. 5" />
              </label>
              <label className="field">
                <span>VF (Tage verkaufsfähig)</span>
                <input value={f.vf} onChange={(e) => setF((p) => ({ ...p, vf: onlyNum(e.target.value) }))} inputMode="decimal" placeholder="z. B. 2" />
              </label>
            </div>
            <label className="check">
              <input type="checkbox" checked={f.retoure} onChange={(e) => setF((p) => ({ ...p, retoure: e.target.checked }))} />
              <span>Retoure-Artikel (R)</span>
            </label>
            <label className="check">
              <input type="checkbox" checked={f.neu} onChange={(e) => setF((p) => ({ ...p, neu: e.target.checked }))} />
              <span>Neu (Stern im Ausdruck)</span>
            </label>
          </div>

          <div className="id-right">
            <div className="field">
              <span>Produktgruppe</span>
              <div className="picker small">
                {groupOptions.map((g) => (
                  <button type="button" key={g} className={'opt' + (f.group === g ? ' on' : '')} onClick={() => onGroup(g)}>
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <span>Bäcker</span>
              <div className="picker small">
                {companies.map((c) => (
                  <button
                    type="button"
                    key={c.key}
                    className={'opt' + ((current && current.key === c.key) || pendingCompany === c.key ? ' on' : '')}
                    onClick={() => pickCompany(c)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {openCompany && openCompany.suppliers.length > 1 && (
              <div className="field">
                <span>{openCompany.label}: welcher Lieferant?</span>
                <div className="picker small">
                  {openCompany.suppliers.map((s) => (
                    <button type="button" key={s} className={'opt soft' + (f.supplier === s ? ' on' : '')} onClick={() => setF((p) => ({ ...p, supplier: s }))}>
                      {subOf(s)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {err && <div className="hint bad">{err}</div>}

        <div className="dialog-actions">
          {isEdit && initial.ean && onScan && (
            <button type="button" className="btn" onClick={() => onScan(initial)}>
              Barcode groß
            </button>
          )}
          {isEdit && (
            <button type="button" className="btn danger" onClick={() => onDelete(initial.id)}>
              Löschen
            </button>
          )}
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Abbrechen
          </button>
          <button type="submit" className="btn primary">
            Speichern
          </button>
        </div>
      </form>
    </div>
  );
}
