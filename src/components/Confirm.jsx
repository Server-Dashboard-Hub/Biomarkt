import { useEffect } from 'react';

// Eigenes Bestaetigungs-Fenster (statt des Browser-Popups "Seite sagt ...")
export default function Confirm({ title, text, okLabel = 'OK', danger = false, onOk, onCancel }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onCancel();
      if (e.key === 'Enter') onOk();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onOk, onCancel]);

  return (
    <div className="overlay confirm-overlay" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="dialog confirm-dialog" role="alertdialog" aria-modal="true" aria-label={title}>
        <div className={'confirm-icon' + (danger ? ' danger' : '')} aria-hidden="true">
          {danger ? '!' : '?'}
        </div>
        <h2>{title}</h2>
        {text && <p>{text}</p>}
        <div className="confirm-actions">
          <button type="button" className="btn" onClick={onCancel}>
            Abbrechen
          </button>
          <button type="button" className={'btn ' + (danger ? 'btn-danger-fill' : 'primary')} onClick={onOk} autoFocus>
            {okLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
