import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth, LOGIN_EMAIL } from './firebase.js';

// undefined = pruefe noch, null = nicht angemeldet, sonst Nutzer
export function useAuth() {
  const [user, setUser] = useState(undefined);
  useEffect(() => onAuthStateChanged(auth, (u) => setUser(u || null)), []);
  return user;
}

export const login = (password) => signInWithEmailAndPassword(auth, LOGIN_EMAIL, password);
export const logout = () => signOut(auth);

export function loginErrorText(e) {
  const code = (e && e.code) || '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/invalid-login-credentials') return 'Das Passwort stimmt nicht.';
  if (code === 'auth/user-not-found') return 'Der Zugang ist in Firebase noch nicht angelegt.';
  if (code === 'auth/operation-not-allowed') return 'Anmeldung mit Passwort ist in Firebase noch nicht aktiviert.';
  if (code === 'auth/too-many-requests') return 'Zu viele Versuche. Bitte kurz warten.';
  if (code === 'auth/network-request-failed') return 'Keine Internetverbindung.';
  if (code === 'auth/unauthorized-domain') return 'Diese Adresse ist in Firebase nicht freigegeben.';
  return 'Anmeldung fehlgeschlagen.';
}
