# MedVent

Medienverwaltung für Filme, Musik und Events mit gemeinsamer Planung in der Familie und unter Freunden. Die Diplomarbeit wird im Rahmen des Lehrgangs Informatik an der ZbW durchgeführt.

| Bereich | Datenquelle |
| --- | --- |
| Filme & Serien | TMDB |
| Musik | Spotify |
| Events | Ticketmaster |

## Technologie

React, Vite und TypeScript im Frontend, Vercel Functions für die API-Anbindungen, MongoDB Atlas als Datenbank, Vitest für Tests, Deployment auf Vercel.

## Lokal starten

Voraussetzung: Node.js 26 (siehe `.nvmrc`).

```bash
npm install     # Abhängigkeiten installieren
npm run dev     # Entwicklungsserver auf http://localhost:5173
npm test        # Unit-Tests
npm run build   # Produktions-Build nach dist/
```
