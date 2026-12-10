import { useState } from 'react';
import Leaf from './Leaf.jsx';
import { login, loginErrorText } from '../lib/useAuth.js';

export default function Login() {
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!pw || busy) return;
    setBusy(true);
    setError('');
    try {
      await login(pw);
    } catch (err) {
      setError(loginErrorText(err));
      setBusy(false);
    }
  };

  return (
    <main className="login">
      <form className="login-card" onSubmit={submit}>
        <div className="login-badge" aria-hidden="true">
          <Leaf size={44} />
        </div>
        <h1>Backtheke</h1>
        <p className="muted">Bitte Passwort eingeben.</p>
        <input
          type="password"
          autoFocus
          autoComplete="current-password"
          placeholder="Passwort"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          aria-label="Passwort"
        />
        {error && <div className="im-error">{error}</div>}
        <button type="submit" className="btn primary" disabled={!pw || busy}>
          {busy ? 'Moment …' : 'Anmelden'}
        </button>
      </form>
    </main>
  );
}
