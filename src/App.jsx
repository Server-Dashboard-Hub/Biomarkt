import { useEffect, useState } from 'react';
import Start from './pages/Start.jsx';
import Baeckerliste from './pages/Baeckerliste.jsx';
import Pfand from './pages/Pfand.jsx';
import Leaf from './components/Leaf.jsx';
import ThemeToggle from './components/ThemeToggle.jsx';
import { storage } from './lib/storage.js';
import Login from './components/Login.jsx';
import { useAuth, logout } from './lib/useAuth.js';

// Einfaches Hash-Routing (#/baeckerliste, #/pfand): laeuft auf GitHub Pages ohne Server-Konfiguration.
function readRoute() {
  const h = window.location.hash.replace(/^#/, '');
  return h || '/';
}

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const user = useAuth();
  const [theme, setTheme] = useState(() => storage.get('theme', 'light'));

  useEffect(() => {
    const onChange = () => setRoute(readRoute());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    storage.set('theme', theme);
  }, [theme]);

  return (
    <>
      <header className="site-header no-print">
        <div className="site-header-inner">
          <div className="header-left">
            <a className="brand" href="#/" aria-label="Startseite">
              <span className="brand-mark"><Leaf size={24} /></span>
            </a>
            {user && route !== '/' && (
              <a className="back-btn" href="#/" aria-label="Zurück zur Startseite">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M15 5l-7 7 7 7" />
                </svg>
                Zurück
              </a>
            )}
          </div>
          <div className="header-tools">
            <ThemeToggle theme={theme} onChange={setTheme} />
            {user && (
              <button type="button" className="logout" onClick={logout} title="Abmelden">
                Abmelden
              </button>
            )}
          </div>
        </div>
      </header>
      {user === undefined ? (
        <div className="loading">Lädt …</div>
      ) : user === null ? (
        <Login />
      ) : route.startsWith('/baeckerliste') ? (
        <Baeckerliste />
      ) : route.startsWith('/pfand') ? (
        <Pfand />
      ) : (
        <Start />
      )}
    </>
  );
}
