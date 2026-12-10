import { memo, useMemo } from 'react';
import { eanModules } from '../lib/ean.js';

// EAN-13 als SVG (Vektor, bleibt beim Drucken und Zoomen scharf).
const M = 2; // Breite eines Moduls im viewBox
const Q = 9 * M; // Ruhezone links/rechts
const BAR_H = 60;
const TALL_H = 67;
const TEXT_Y = 82;
const W = (95 + 18) * M;

function isTall(i) {
  return i < 3 || (i >= 45 && i < 50) || i >= 92;
}

function Barcode({ code, className = '', flat = false, plain = false }) {
  // plain: nur Balken, ohne Ziffern, volle Hoehe (Druck, wird in der Hoehe frei gestreckt)
  const barH = plain ? 40 : flat ? 48 : BAR_H;
  const tallH = plain ? 40 : flat ? 53 : TALL_H;
  const textY = flat ? 68 : TEXT_Y;
  const vbH = plain ? 40 : flat ? 74 : 90;
  const { rects, digits } = useMemo(() => {
    const mods = eanModules(code);
    const r = [];
    let i = 0;
    while (i < 95) {
      if (mods[i] === '1') {
        const s = i;
        const tall = isTall(i);
        while (i + 1 < 95 && mods[i + 1] === '1' && isTall(i + 1) === tall) i++;
        r.push({ x: Q + s * M, w: (i - s + 1) * M, h: tall ? tallH : barH });
      }
      i++;
    }
    const t = [{ x: Q - 9, c: code[0] }];
    for (let k = 0; k < 6; k++) t.push({ x: Q + (3 + 7 * k + 3.5) * M, c: code[1 + k] });
    for (let k = 0; k < 6; k++) t.push({ x: Q + (50 + 7 * k + 3.5) * M, c: code[7 + k] });
    return { rects: r, digits: t };
  }, [code, barH, tallH]);
  if (plain) digits.length = 0;

  return (
    <svg
      className={'barcode ' + className}
      viewBox={`0 0 ${W} ${vbH}`}
      preserveAspectRatio={plain ? 'none' : undefined}
      role="img"
      aria-label={`Barcode ${code}`}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width={W} height={vbH} fill="#fff" />
      <g fill="#000">
        {rects.map((r, i) => (
          <rect key={i} x={r.x} y="0" width={r.w} height={r.h} />
        ))}
      </g>
      <g
        fill="#000"
        fontFamily={flat ? "'Helvetica Neue', Helvetica, Arial, sans-serif" : "'Courier New', Courier, monospace"}
        fontSize={flat ? 17 : 14.5}
        fontWeight={flat ? 600 : 700}
        textAnchor="middle"
      >
        {digits.map((d, i) => (
          <text key={i} x={d.x} y={textY}>
            {d.c}
          </text>
        ))}
      </g>
    </svg>
  );
}

export default memo(Barcode);
