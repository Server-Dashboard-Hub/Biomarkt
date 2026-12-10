// Vorgefertigte Produktgruppen (nur Namen, keine Artikeldaten).
// Werden im "Artikel hinzufuegen"-Dialog als Auswahllisten angeboten und bestimmen die Reihenfolge.
// Die Artikel selbst liegen nur in der Datenbank.

export const GROUPS = [
  "WEIH_THEKE",
  "BT Herzhafte Snacks",
  "BT Kuchen/Torten",
  "BT Dauergebäck",
  "BT Feingebäck",
  "BT Brötchen",
  "BT Brot",
  "BT FriBrot",
  "BT FriBrot Glutenfr.",
  "BT TK Torte/Kuchen",
  "BT TK Feingebäck",
  "BT TK Herzhaft Snacks",
  "BT TK Saison",
  "BT TK Brötchen",
  "BT TK Brot"
];

// Lieferanten stehen bewusst nicht im Code: sie kommen aus den Artikeln in der Datenbank.
export function suppliersFrom(items) {
  return [...new Set((items || []).map((it) => it.supplier).filter(Boolean))];
}

// Lieferanten, die in dieser Produktgruppe schon vorkommen
export function suppliersFor(group, items) {
  return suppliersFrom((items || []).filter((it) => it.group === group));
}

// Baecker = Firma (Teil vor " / "); die Zentrale hat viele Unter-Lieferanten.
export const companyOf = (supplier) => supplier.split(' / ')[0].trim();
export const subOf = (supplier) => (supplier.includes(' / ') ? supplier.split(' / ').slice(1).join(' / ').trim() : supplier);

const RANK = ['biobackhaus', 'zeit für brot', 'märkisch', 'beumer'];
const rank = (name) => {
  const i = RANK.findIndex((k) => name.toLowerCase().includes(k));
  return i < 0 ? RANK.length : i;
};

// [{ key, label, suppliers: [..] }] in der festen Baecker-Reihenfolge
export function companiesFrom(suppliers) {
  const map = new Map();
  suppliers.forEach((s) => {
    const k = companyOf(s);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(s);
  });
  return [...map.entries()]
    .map(([key, list]) => ({
      key,
      suppliers: list.sort((a, b) => subOf(a).localeCompare(subOf(b), 'de')),
      label: list.length > 1 ? key.replace(/ GmbH.*$/, '').replace(/ - Zentrale$/, '') : subOf(list[0]),
    }))
    .sort((a, b) => rank(a.key) - rank(b.key) || a.key.localeCompare(b.key, 'de'));
}
