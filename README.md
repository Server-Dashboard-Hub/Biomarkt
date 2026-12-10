# Backtheke

Kleine interne Web-App für eine Backtheke: Artikelliste mit Barcodes und eine Druckvorlage
zum Ausfüllen von Hand (Ziehen/Abschrift pro Wochentag, Kundenbestellungen).

Gebaut mit React + Vite. Die Seite wird bei jedem Push auf `main` automatisch über
GitHub Actions gebaut und auf GitHub Pages veröffentlicht.

## Entwickeln

```bash
npm install
npm run dev     # http://localhost:5173
npm run build   # fertige Seite in dist/
```

## Hinweise

- Zugang nur mit Team-Passwort. Es steht nicht im Code.
- Artikeldaten liegen nicht im Repository, sondern in einer geschützten Datenbank.
- Kundendaten werden nicht in der App gespeichert, sie stehen nur auf dem ausgedruckten Blatt.
