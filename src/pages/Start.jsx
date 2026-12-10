import Leaf from '../components/Leaf.jsx';

const today = () =>
  new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });

export default function Start() {
  return (
    <main className="start">
      <header className="hero">
        <svg className="hero-bg" viewBox="0 0 400 300" aria-hidden="true">
          <g fill="currentColor">
            <path d="M330 30C250 30 200 80 205 150c0 8 1 16 4 23 20-34 52-62 92-80-30 22-56 52-72 90 8 4 17 6 27 6 56 0 90-52 74-159z" />
            <path d="M120 170C70 175 40 210 46 255c0 5 1 10 3 14 12-24 33-44 60-56-19 16-35 36-44 60 6 3 12 4 19 4 36 0 55-38 36-107z" opacity=".6" />
          </g>
        </svg>
        <div className="hero-text">
          <span className="hero-kicker">{today()}</span>
          <h1>Biomarkt</h1>
          <p>Backtheke · Bäckerliste, Pfand und Druckvorlagen</p>
        </div>
        <div className="hero-badge" aria-hidden="true">
          <Leaf size={96} />
        </div>
      </header>

      <section className="tiles">
        <a className="tile tile-main" href="#/baeckerliste">
          <div className="tile-top">
            <div className="tile-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19V9a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v10" />
                <path d="M4 19h16" />
                <path d="M9 10l2 2M13 10l2 2" />
              </svg>
            </div>
            <span className="tile-arrow" aria-hidden="true">→</span>
          </div>
          <div className="tile-title">Bäckerliste</div>
          <div className="tile-text">Alle Backwaren nach Bäcker sortiert, mit Barcode, VF und Bestelleinheit.</div>
          <div className="tile-chips">
            <span>Drucken</span>
            <span>PDF-Import</span>
            <span>Barcodes</span>
          </div>
        </a>
        <a className="tile tile-main" href="#/pfand">
          <div className="tile-top">
            <div className="tile-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9h18l-1.5 11h-15z" />
                <path d="M7 9V5.5a1.5 1.5 0 0 1 3 0V9M14 9V5.5a1.5 1.5 0 0 1 3 0V9" />
                <path d="M8 13v4M12 13v4M16 13v4" />
              </svg>
            </div>
            <span className="tile-arrow" aria-hidden="true">→</span>
          </div>
          <div className="tile-title">Pfand</div>
          <div className="tile-text">Pfand-Nummern und Beträge für volle und leere Kästen, nach Gruppen sortiert.</div>
          <div className="tile-chips">
            <span>Suchen</span>
            <span>Bearbeiten</span>
            <span>Drucken</span>
          </div>
        </a>
      </section>
    </main>
  );
}
