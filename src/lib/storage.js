// Lokale Einstellungen im Browser (Design, Druck-Optionen). Die Artikel liegen in der Datenbank.
const PREFIX = 'bt.';

export const storage = {
  get(key, fallback) {
    try {
      const raw = window.localStorage.getItem(PREFIX + key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      /* Speicher voll oder gesperrt: App laeuft ohne Speichern weiter */
    }
  },
  remove(key) {
    try {
      window.localStorage.removeItem(PREFIX + key);
    } catch {
      /* ignorieren */
    }
  },
};
