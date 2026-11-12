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

Die API (`api/`) läuft als Vercel Functions und wird auf den Preview-Deployments jedes Pull Requests getestet.

## Datenbank

`.env.example` nach `.env.local` kopieren und die MongoDB-Werte eintragen.

```bash
npm run db:setup   # Collections, Validierung und Indizes anlegen (mehrfach ausführbar)
npm run db:seed    # zusätzlich Testdaten – nur in eine Datenbank mit "test" im Namen
```

Verbindung prüfen: `GET /api/health` → `{ "status": "ok", "database": "medvent_test" }`

## Dokumentation
Folgende Kapitel können im Bericht nachgeschaut werden:

- Datenmodell und ERD
- Mapping-Regeln pro API
- Datenbank: Verbindung, Indizes, Testdaten
