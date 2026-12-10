import { useCallback, useEffect, useState } from 'react';
import { ref, onValue, set, update } from 'firebase/database';
import { db } from './firebase.js';

// Pfand-Artikel liegen gemeinsam in der Datenbank (Pfad backtheke/pfand, ein Eintrag je Artikel).
// Wie bei der Baeckerliste stehen die Daten bewusst nicht im Code (oeffentliches Repo).
const PATH = 'backtheke/pfand';

export function useSharedPfand() {
  const [items, setItems] = useState(null); // null = laedt noch
  const [error, setError] = useState('');

  useEffect(
    () =>
      onValue(
        ref(db, PATH),
        (snap) => {
          setError('');
          const val = snap.val() || {};
          setItems(Object.entries(val).map(([id, it]) => ({ ...it, id })));
        },
        (e) => setError('Daten konnten nicht geladen werden: ' + (e && e.message))
      ),
    []
  );

  const fail = (e) => setError('Speichern nicht möglich: ' + (e && e.message));

  // eine Zeile speichern (neu oder geaendert)
  const save = useCallback((item) => {
    const { id, ...data } = item;
    const key = id || 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    const clean = JSON.parse(JSON.stringify(data)); // undefined-Felder entfernen
    return set(ref(db, PATH + '/' + key), clean).catch(fail);
  }, []);

  const remove = useCallback((id) => set(ref(db, PATH + '/' + id), null).catch(fail), []);

  // ganze Liste einmalig hochladen (Startliste aus Datei)
  const importAll = useCallback((obj) => update(ref(db, PATH), obj).catch(fail), []);

  return { items, error, save, remove, importAll };
}
