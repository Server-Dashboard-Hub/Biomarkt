import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { storage } from './lib/storage.js';
// Schriften liegen lokal im Projekt (kein Google-Server)
import '@fontsource-variable/nunito';
import '@fontsource-variable/fraunces';
import './index.css';

// Theme vor dem ersten Rendern setzen (Standard: hell), damit nichts aufblitzt.
document.documentElement.setAttribute('data-theme', storage.get('theme', 'light'));

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
