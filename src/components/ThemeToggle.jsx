// Sonne / Mond: wechselt zwischen hellem (Standard) und dunklem Modus.
export default function ThemeToggle({ theme, onChange }) {
  return (
    <div className="theme-toggle" role="group" aria-label="Darstellung">
      <button
        type="button"
        className={theme === 'light' ? 'on' : ''}
        onClick={() => onChange('light')}
        aria-pressed={theme === 'light'}
        aria-label="Heller Modus"
        title="Hell"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      </button>
      <button
        type="button"
        className={theme === 'dark' ? 'on' : ''}
        onClick={() => onChange('dark')}
        aria-pressed={theme === 'dark'}
        aria-label="Dunkler Modus"
        title="Dunkel"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
        </svg>
      </button>
    </div>
  );
}
