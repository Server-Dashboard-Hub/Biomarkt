// EAN-13 Hilfsfunktionen (Pruefziffer + Balkenmuster)
const L = [
  '0001101', '0011001', '0010011', '0111101', '0100011',
  '0110001', '0101111', '0111011', '0110111', '0001011',
];
const PARITY = [
  'LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG',
  'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL',
];

const invert = (s) => s.split('').map((c) => (c === '1' ? '0' : '1')).join('');
const G = (d) => invert(L[d]).split('').reverse().join('');
const R = (d) => invert(L[d]);

export function checkDigit(body12) {
  let sum = 0;
  let w = 3;
  for (let i = body12.length - 1; i >= 0; i--) {
    sum += Number(body12[i]) * w;
    w = w === 3 ? 1 : 3;
  }
  return (10 - (sum % 10)) % 10;
}

// 95 Module: 1 = Balken, 0 = Luecke
export function eanModules(full13) {
  const par = PARITY[Number(full13[0])];
  let left = '';
  for (let i = 0; i < 6; i++) {
    const d = Number(full13[1 + i]);
    left += par[i] === 'L' ? L[d] : G(d);
  }
  let right = '';
  for (let i = 0; i < 6; i++) right += R(Number(full13[7 + i]));
  return '101' + left + '01010' + right + '101';
}

// Eingabe pruefen: 12 Ziffern -> Pruefziffer wird ergaenzt, 13 Ziffern -> Pruefziffer wird geprueft
export function parseEan(input) {
  const d = String(input || '').replace(/\D/g, '');
  if (!d) return { empty: true, ok: true, full: '' };
  if (d.length === 12) return { ok: true, full: d + checkDigit(d), added: true };
  if (d.length === 13) {
    const cd = checkDigit(d.slice(0, 12));
    if (cd === Number(d[12])) return { ok: true, full: d };
    return { ok: false, error: `Prüfziffer stimmt nicht (erwartet ${cd})` };
  }
  return { ok: false, error: `${d.length} Stellen: erwartet 12 oder 13 Ziffern` };
}

// Umkehrung: 95 Module (Array aus 0/1 oder String) -> 13 Ziffern, oder null wenn kein gueltiger EAN-13
export function decodeEanModules(mods) {
  const s = Array.isArray(mods) ? mods.join('') : mods;
  if (s.length !== 95 || s.slice(0, 3) !== '101' || s.slice(45, 50) !== '01010' || s.slice(92) !== '101') return null;
  const lookup = new Map();
  for (let d = 0; d < 10; d++) {
    lookup.set(L[d], ['L', d]);
    lookup.set(G(d), ['G', d]);
  }
  let parity = '';
  let digits = '';
  for (let i = 0; i < 6; i++) {
    const hit = lookup.get(s.slice(3 + i * 7, 10 + i * 7));
    if (!hit) return null;
    parity += hit[0];
    digits += hit[1];
  }
  const first = PARITY.indexOf(parity);
  if (first < 0) return null;
  const rightLookup = new Map(Array.from({ length: 10 }, (_, d) => [R(d), d]));
  for (let i = 0; i < 6; i++) {
    const d = rightLookup.get(s.slice(50 + i * 7, 57 + i * 7));
    if (d === undefined) return null;
    digits += d;
  }
  const full = String(first) + digits;
  return checkDigit(full.slice(0, 12)) === Number(full[12]) ? full : null;
}
