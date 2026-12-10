import { useEffect, useState } from 'react';
import { useScrollLock } from '../lib/useScrollLock.js';

// "2,40" / "2.4" / "2,40 €" -> 2.4 ; leer -> undefined ; ungueltig -> NaN
const toNum = (s) => {
  const t = String(s ?? '').replace('€', '').replace(/\s/g, '').replace(',', '.');
  if (!t) return undefined;
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
};
const fromNum = (v) => (v === undefined || v === null ? '' : Number(v).toFixed(2).replace('.', ','));

// Dialog zum Anlegen und Bearbeiten eines Pfand-Artikels (gleicher Aufbau wie der Artikel-Dialog)
export default function PfandDialog({ initial, groups, onSave, onDelete, onClose }) {
  useScrollLock(true);
  const isEdit = Boolean(initial && initial.id);
  const [f, setF] = useState({
    name: initial?.name || '',
    menge: initial?.menge || '',
    group: initial?.group || '',
    newGroup: '',
    nrVoll: initial?.nrVoll || '',
    preisVoll: fromNum(initial?.preisVoll),
    nrLeer: initial?.nrLeer || '',
    preisLeer: fromNum(initial?.preisLeer),
  });
  const [err, setErr] = useState('');

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    const group = (f.group === '__neu' ? f.newGroup : f.group).trim();
    const preisVoll = toNum(f.preisVoll);
    const preisLeer = toNum(f.preisLeer);
    if (!f.name.trim()) return setErr('Bitte eine Bezeichnung eingeben.');
    if (!group) return setErr('Bitte eine Gruppe wählen oder neu eingeben.');
    if (!f.nrVoll.trim()) return setErr('Bitte die Art.-Nr. (voll) eingeben.');
    if (Number.isNaN(preisVoll) || Number.isNaN(preisLeer)) return setErr('Pfand bitte als Betrag eingeben, z. B. 2,40.');
    onSave({
      ...(isEdit ? { id: initial.id } : {}),
      name: f.name.trim(),
      menge: f.menge.trim() || undefined,
      group,
      nrVoll: f.nrVoll.trim(),
      preisVoll,
      nrLeer: f.nrLeer.trim() || undefined,
      preisLeer,
    });
  };

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="dialog item-dialog pf-dialog" onSubmit={submit}>
        <div className="id-head">
          <h2>{isEdit ? 'Pfand-Artikel bearbeiten' : 'Pfand-Artikel hinzufügen'}</h2>
          <button type="button" className="id-close" onClick={onClose} aria-label="Schließen">
            ✕
          </button>
        </div>

        <div className="id-grid">
          <div className="id-left">
            <label className="field">
              <span>Bezeichnung</span>
              <input value={f.name} onChange={set('name')} autoFocus placeholder="z. B. Lauretana" />
            </label>
            <label className="field">
              <span>Menge / Gebinde</span>
              <input value={f.menge} onChange={set('menge')} placeholder="z. B. 6 x 1 ltr" />
            </label>
            <div className="row2">
              <label className="field">
                <span>Art.-Nr. voll</span>
                <input value={f.nrVoll} onChange={set('nrVoll')} inputMode="numeric" placeholder="99 88 86" />
              </label>
              <label className="field">
                <span>Pfand voll (€)</span>
                <input value={f.preisVoll} onChange={set('preisVoll')} inputMode="decimal" placeholder="2,40" />
              </label>
            </div>
            <div className="row2">
              <label className="field">
                <span>Art.-Nr. leer</span>
                <input value={f.nrLeer} onChange={set('nrLeer')} inputMode="numeric" placeholder="optional" />
              </label>
              <label className="field">
                <span>Pfand leer (€)</span>
                <input value={f.preisLeer} onChange={set('preisLeer')} inputMode="decimal" placeholder="optional" />
              </label>
            </div>
          </div>

          <div className="id-right">
            <div className="field">
              <span>Gruppe</span>
              <div className="picker small">
                {groups.map((g) => (
                  <button type="button" key={g} className={'opt' + (f.group === g ? ' on' : '')} onClick={() => setF((p) => ({ ...p, group: g }))}>
                    {g}
                  </button>
                ))}
                <button type="button" className={'opt soft' + (f.group === '__neu' ? ' on' : '')} onClick={() => setF((p) => ({ ...p, group: '__neu' }))}>
                  + neue Gruppe
                </button>
              </div>
            </div>
            {f.group === '__neu' && (
              <label className="field">
                <span>Name der neuen Gruppe</span>
                <input value={f.newGroup} onChange={set('newGroup')} placeholder="z. B. Saft" />
              </label>
            )}
          </div>
        </div>

        {err && <div className="hint bad">{err}</div>}

        <div className="dialog-actions">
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
