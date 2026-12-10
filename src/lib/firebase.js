// Firebase-Verbindung (Realtime Database + Anmeldung).
// Der apiKey ist bei Firebase-Webprojekten kein Geheimnis. Geschuetzt sind die Daten durch die
// Datenbank-Regeln: nur angemeldete Nutzer duerfen lesen und schreiben (siehe README).
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  apiKey: 'AIzaSyAL9Z1kAquRXWFAdrRpDsfQwIIOgXlfcCY',
  authDomain: 'bio-projekt-7b705.firebaseapp.com',
  databaseURL: 'https://bio-projekt-7b705-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'bio-projekt-7b705',
  storageBucket: 'bio-projekt-7b705.firebasestorage.app',
  messagingSenderId: '608744954313',
  appId: '1:608744954313:web:db380855266196eeaa7018',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);

// Gemeinsamer Zugang fuer das Team. Das Passwort steht NICHT im Code, es wird beim Anmelden eingegeben.
export const LOGIN_EMAIL = 'backtheke@bio-projekt.app';
