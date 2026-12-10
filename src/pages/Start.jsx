import { useEffect, useState } from 'react';
import Leaf from '../components/Leaf.jsx';

const greeting = (h) => (h < 11 ? 'Guten Morgen' : h < 17 ? 'Hallo' : 'Guten Abend');
const dateText = (d) => d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
const timeText = (d) => d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

// Uhrzeit, die jede Minute weiterspringt
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let t;
    const tick = () => {
      setNow(new Date());
      t = setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
    };
    t = setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
    return () => clearTimeout(t);
  }, []);
  return now;
}

const ICONS = {
  brot: (
    <>
      <path d="M4 19V9a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v10" />
      <path d="M4 19h16" />
      <path d="M9 10l2 2M13 10l2 2" />
    </>
  ),
  pfand: (
    <>
      <path d="M3 9h18l-1.5 11h-15z" />
      <path d="M7 9V5.5a1.5 1.5 0 0 1 3 0V9M14 9V5.5a1.5 1.5 0 0 1 3 0V9" />
      <path d="M8 13v4M12 13v4M16 13v4" />
    </>
  ),
  kunde: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2.5" />
      <path d="M9 4.5V3.8A1.8 1.8 0 0 1 10.8 2h2.4A1.8 1.8 0 0 1 15 3.8v.7" />
      <path d="M8.5 10h7M8.5 13.5h7M8.5 17h4" />
    </>
  ),
};

const TILES = [
  {
    key: 'baecker',
    href: '#/baeckerliste',
    icon: 'brot',
    title: 'Bäckerliste',
    text: 'Alle Backwaren nach Bäcker sortiert, mit Barcode, VF und Bestelleinheit.',
    chips: ['Drucken', 'PDF-Import', 'Barcodes'],
  },
  {
    key: 'pfand',
    href: '#/pfand',
    icon: 'pfand',
    title: 'Pfand',
    text: 'Pfand-Nummern für volle und leere Kästen. Am Handy zählen, Zählblatt drucken.',
    chips: ['Zählen', 'Drucken', 'Suchen'],
  },
  {
    key: 'kunde',
    icon: 'kunde',
    title: 'Kundenbestellung',
    text: 'Bestellungen von Kunden schnell erfassen und im Blick behalten.',
    chips: [],
    soon: true,
  },
];

function Tile({ t, i }) {
  const inner = (
    <>
      <div className="home-tile-top">
        <div className="home-tile-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            {ICONS[t.icon]}
          </svg>
        </div>
        {t.soon ? (
          <span className="home-soon">Bald</span>
        ) : (
          <span className="home-arrow" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </span>
        )}
      </div>
      <h2 className="home-tile-title">{t.title}</h2>
      <p className="home-tile-text">{t.text}</p>
      {t.chips.length > 0 && (
        <div className="home-chips">
          {t.chips.map((c) => (
            <span key={c}>{c}</span>
          ))}
        </div>
      )}
    </>
  );
  const cls = `home-tile t-${t.key}` + (t.soon ? ' soon' : '');
  const style = { animationDelay: 0.08 + i * 0.08 + 's' };
  return t.soon ? (
    <div className={cls} style={style} aria-disabled="true">
      {inner}
    </div>
  ) : (
    <a className={cls} href={t.href} style={style}>
      {inner}
    </a>
  );
}

export default function Start() {
  const now = useNow();
  return (
    <main className="home">
      <header className="home-hero">
        <div className="home-hero-deco" aria-hidden="true">
          <Leaf size={260} />
        </div>
        <div className="home-hero-text">
          <span className="home-kicker">{greeting(now.getHours())}</span>
          <h1>Biomarkt</h1>
          <p>Backtheke · alles für den Tag an einem Ort</p>
        </div>
        <div className="home-clock" aria-label="Uhrzeit und Datum">
          <strong>{timeText(now)}</strong>
          <span>{dateText(now)}</span>
        </div>
      </header>

      <div className="home-label">Bereiche</div>
      <section className="home-tiles">
        {TILES.map((t, i) => (
          <Tile key={t.key} t={t} i={i} />
        ))}
      </section>
    </main>
  );
}
