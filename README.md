# MedVent

Medienverwaltung für Filme, Musik und Events mit gemeinsamer Planung in der Familie und unter Freunden. Die Diplomarbeit wird im Rahmen des Lehrgangs Informatik an der ZbW durchgeführt.

| Bereich | Datenquelle |
| --- | --- |
| Filme & Serien | TMDB |
| Musik | Spotify |
| Events | Ticketmaster |

## Technologie

React, Vite und TypeScript im Frontend, Vercel Functions für die API-Anbindungen, MongoDB Atlas als Datenbank, Vitest für Tests, Deployment auf Vercel.

## Projektstruktur

```
src/            Frontend (React)
  api/          Aufruf der eigenen Functions unter /api
  components/   Wiederverwendbare Bausteine (Bereichsgerüst mit Registern, Karten, Hinweise)
  hooks/        Daten laden, verzögerte Suche beim Tippen
  layout/       Grundlayout und Navigation
  pages/        Seiten; ein Ordner pro Bereich mit Bereichsseite und Registern
    movies/     Filme & Serien
    events/     Konzerte & Veranstaltungen
    music/      Musik
  testing/      Hilfsfunktionen für Tests
  utils/        Formatierung (z. B. Datum)
api/            Vercel Functions – jede Datei ist ein Endpunkt unter /api
lib/            Code für die Functions (u. a. HTTP-Hilfen, Eingabeprüfung)
  db/           DB-Verbindung, Datenmodell, Schema, Indizes, Testdaten
  movies/       TMDB: API aufrufen und Antwort ins eigene Modell übersetzen
  events/       Ticketmaster: API aufrufen und Antwort ins eigene Modell übersetzen
  music/        Spotify: API aufrufen und Antwort ins eigene Modell übersetzen
  testing/      Hilfsfunktionen für Tests
shared/         Gemeinsames Medienmodell für Frontend und Functions
scripts/        Einmalige Skripte (Datenbank einrichten)
```

## Lokal starten

Voraussetzung: Node.js 26 (siehe `.nvmrc`).

```bash
npm install     # Abhängigkeiten installieren
npm run dev     # nur Frontend auf http://localhost:5173 – ohne Daten, /api läuft hier nicht
vercel dev      # Frontend und Functions auf http://localhost:3000
```

Für `vercel dev` braucht es die Vercel CLI (`npm install -g vercel`) und einmalig `vercel login` sowie `vercel link` (bestehendes Projekt wählen). Die Functions lesen dann die Werte aus `.env.local`. Zusätzlich wird jeder Pull Request auf einem eigenen Preview-Deployment getestet.

## Umgebungsvariablen

`.env.example` nach `.env.local` kopieren und die Werte eintragen. `.env.local` wird nie eingecheckt.

| Variable | Definition
| --- | --- |
| `MONGODB_URI` | Connection String, Benutzer `medvent_app` (nur `readWrite`) |
| `MONGODB_DB` | Datenbankname - Production: `medvent_prod`, Preview: `medvent_test` |
| `MONGODB_ADMIN_URI` | Connection String, Benutzer `medvent_admin` (`dbAdmin`), nur für `db:setup`/`db:seed` |
| `TMDB_API_KEY` | Zugang TMDB |
| `TICKETMASTER_API_KEY` | Zugang Ticketmaster Discovery API |
| `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` | Zugang Spotify Web API |

Nach einer Änderung der Variablen in Vercel muss neu deployt werden.

## Datenbank

Collections, Validierungsregeln und Indizes werden per Skript angelegt. Die Skripte lesen `.env.local` und können mehrfach ausgeführt werden.

```bash
npm run db:setup   # Collections, Validierung und Indizes anlegen bzw. aktualisieren
npm run db:seed    # zusätzlich Testdaten einspielen – nur in eine Datenbank mit "test" im Namen
```

Produktionsdatenbank einrichten (PowerShell, ohne Testdaten):

```powershell
$env:MONGODB_DB='medvent_prod'; npm run db:setup; Remove-Item Env:MONGODB_DB
```

## API

| Endpunkt | Beschreibung |
| --- | --- |
| `GET /api/health` | Prüft die DB-Verbindung → `{ "status": "ok", "database": "medvent_test" }`, sonst HTTP 503 |
| `GET /api/tmdb?q=<Suchbegriff>` | Filme und Serien suchen → `{ "results": Movie[] }` |
| `GET /api/tmdb?list=trending\|now-playing` | Beliebt diese Woche bzw. aktuell im Kino (Schweiz) |
| `GET /api/tmdb?type=film\|serie&id=<id>` | Detailansicht → `Movie`, unbekannte ID → HTTP 404 |
| `GET /api/movies` | Film-Favoriten und Watchlist, zuletzt geänderte zuerst → `{ "results": TrackedMovie[] }` |
| `PUT /api/movies` | Film auf eine Liste setzen oder von ihr nehmen, Body `{ "tmdbId": 10, "type": "film\|serie", "list": "favorite\|watchlist", "active": true }` → `{ "movie": Movie }`, beim Entfernen `null`; der Server holt den Film bei TMDB und speichert eine Kopie |
| `GET /api/ticketmaster?q=&city=&from=&to=&category=` | Events in der Schweiz suchen, alle Angaben optional (Datum `JJJJ-MM-TT`, `category` = `music`, `sports` oder `arts`), ohne Angaben die nächsten Events → `{ "results": TmEvent[] }` |
| `GET /api/ticketmaster?id=<id>` | Detailansicht inkl. Adresse, Bild und Beschreibung → `TmEvent`, unbekannte ID → HTTP 404 |
| `GET /api/event-favorites` | Gemerkte Events, nach Datum → `{ "results": TmEvent[] }` |
| `POST /api/event-favorites` | Event merken, Body `{ "tmEventId": "<id>" }` → `TmEvent`; der Server holt das Event bei Ticketmaster und speichert eine Kopie |
| `DELETE /api/event-favorites?tmEventId=<id>` | Event nicht mehr merken → `{ "tmEventId": "<id>" }` |
| `GET /api/artist-favorites` | Lieblingskünstler, alphabetisch → `{ "results": SpotifyArtist[] }` |
| `POST /api/artist-favorites` | Künstler merken, Body `{ "spotifyArtistId": "<id>" }` → `SpotifyArtist`; der Server holt den Künstler bei Spotify und speichert eine Kopie |
| `DELETE /api/artist-favorites?spotifyArtistId=<id>` | Künstler nicht mehr merken → `{ "spotifyArtistId": "<id>" }` |
| `GET /api/tour-radar?artist=<Name>&artist=…` | Kommende Konzerte der Künstler selbst (ohne Tribute-Bands) weltweit, höchstens 20 Künstler → `{ "results": ArtistTour[] }` |
| `GET /api/spotify-auth?action=login\|logout` | Spotify verbinden bzw. trennen; Spotify kehrt nach der Anmeldung an dieselbe Adresse zurück |
| `GET /api/spotify-me` | Meistgehörte Künstler der verbundenen Person → `{ "connected": true, "artists": SpotifyArtist[] }` |
| `GET /api/spotify?q=<Suchbegriff>` | Künstler und Alben suchen → `{ "artists": SpotifyArtist[], "albums": SpotifyAlbum[] }` |
| `GET /api/spotify?list=new-releases` | Neue Alben der letzten zwei Wochen → `{ "results": SpotifyAlbum[] }` |
| `GET /api/spotify?type=album&id=<id>` | Album mit Titelliste → `SpotifyAlbumDetail`, unbekannte ID → HTTP 404 |

Antworten der externen Quellen werden 24 Stunden im Vercel-CDN zwischengespeichert. Ist eine Quelle gestört, antwortet der Endpunkt mit HTTP 502 und nennt die Quelle (`{ "error": …, "source": "tmdb" }`). Favoriten werden nie zwischengespeichert; ist die Datenbank gestört, antwortet der Endpunkt mit HTTP 503.

## Spotify verbinden (Tour-Radar)

Für die meistgehörten Künstler meldet sich jede Person einmal bei Spotify an. Der Server speichert die Verbindung in einem HttpOnly-Cookie, der Browser sieht das Spotify-Token nie. Einmalig im [Spotify-Dashboard](https://developer.spotify.com/dashboard) der App einrichten:

1. **Redirect URIs** eintragen (exakt, ohne Schrägstrich am Ende):
   - Production: `https://<produktive-domain>/api/spotify-auth`
   - lokal: `http://127.0.0.1:3000/api/spotify-auth` – lokal deshalb über `http://127.0.0.1:3000` statt `localhost` öffnen, Spotify lässt `localhost` nicht zu
2. **User Management:** jede Person mit ihrer Spotify-E-Mail-Adresse freischalten (im Entwicklungsmodus höchstens 5).

Auf Preview-Deployments funktioniert die Anmeldung nicht, weil sich deren Adresse ändert.

## Tests und Qualität

```bash
npm test           # Unit-Tests
npm run coverage   # Tests mit Coverage (Schwelle 50 %)
npm run lint       # oxlint
npm run build      # Typprüfung und Produktions-Build nach dist/
```

Die CI (GitHub Actions) führt bei jedem Pull Request auf `main` Lint, Tests mit Coverage und Build aus.

## Dokumentation

Sämtliche technische Abschnitte wurden schriftlich in der Dokumentation festgehalten. Das beinhaltet unter anderem das Datenmodell (ERD), die Mapping-Regeln pro API sowie Informationen zur Datenbankanbindung. Es wurde bewusst entschieden im GitHub keine /docs Seite aufzubauen.
