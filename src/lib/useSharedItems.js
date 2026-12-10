import { useCallback, useEffect, useRef, useState } from 'react';
import { ref, onValue, set, update } from 'firebase/database';
import { db } from './firebase.js';
import { storage } from './storage.js';
import { splitFlags } from './parseBacklist.js';

// Alle Artikel liegen gemeinsam in der Datenbank (Pfad backtheke/items, ein Eintrag je Artikel).
// Das Feld "print" (Artikel vom Ausdruck ausnehmen) bleibt bewusst nur auf dem eigenen Geraet.
const PATH = 'backtheke/items';

// Eintraege mit "(W)" / "(R)" im Namen werden bereinigt; ein altes Wochenbrot-Merkmal wird entfernt
const fix = (it) => {
  const { wochenbrot, ...rest } = it; // eslint-disable-line no-unused-vars
  if (!/\((?:R|W)\)/.test(rest.name || '')) return wochenbrot === undefined ? it : rest;
  const f = splitFlags(rest.name);
  return { ...rest, name: f.name, retoure: rest.retoure || f.retoure };
};
const strip = ({ print, ...rest }) => rest; // eslint-disable-line no-unused-vars
const norm = (o) => JSON.parse(JSON.stringify(o));
const stable = (v) =>
  JSON.stringify(v, (k, x) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.keys(x).sort().reduce((o, key) => ((o[key] = x[key]), o), {})
      : x
  );
const same = (a, b) => stable(a) === stable(b);

export function useSharedItems() {
  const [items, setItemsState] = useState(null); // null = laedt noch
  const [error, setError] = useState('');
  const remote = useRef({});
  const itemsRef = useRef(null);
  const printOff = useRef(new Set(storage.get('printOff', [])));

  useEffect(() => {
    const r = ref(db, PATH);
    return onValue(
      r,
      (snap) => {
        const val = snap.val();
        if (val == null) {
          // Datenbank leer: alte lokale Liste (falls vorhanden) hochladen, sonst leer starten.
          // Die Artikel stehen bewusst nicht im Code (oeffentliches Repo), sie kommen per PDF-Import.
          const local = storage.get('items', null);
          if (Array.isArray(local) && local.length) {
            set(r, Object.fromEntries(local.map((it) => [it.id, norm(strip(it))]))).catch((e) =>
              setError('Speichern nicht möglich: ' + (e && e.message))
            );
            return;
          }
          remote.current = {};
          itemsRef.current = [];
          setItemsState([]);
          return;
        }
        setError('');
        remote.current = val;
        const list = Object.values(val).map(fix).map((it) => (printOff.current.has(it.id) ? { ...it, print: false } : it));
        itemsRef.current = list;
        setItemsState(list);
      },
      (e) => setError('Daten konnten nicht geladen werden: ' + (e && e.message))
    );
  }, []);

  // Wie setState: Wert oder Funktion(vorherigeListe)
  const setItems = useCallback((updater) => {
    const prev = itemsRef.current || [];
    const next = typeof updater === 'function' ? updater(prev) : updater;
    itemsRef.current = next;
    setItemsState(next);

    const off = next.filter((it) => it.print === false).map((it) => it.id);
    printOff.current = new Set(off);
    storage.set('printOff', off);

    // nur wirklich geaenderte Artikel an die Datenbank schicken
    const updates = {};
    const ids = new Set();
    for (const it of next) {
      ids.add(it.id);
      const clean = norm(strip(it));
      if (!same(remote.current[it.id], clean)) updates[it.id] = clean;
    }
    for (const id of Object.keys(remote.current)) if (!ids.has(id)) updates[id] = null;
    if (Object.keys(updates).length) {
      update(ref(db, PATH), updates).catch((e) => setError('Speichern nicht möglich: ' + (e && e.message)));
    }
  }, []);

  return { items, setItems, error };
}
