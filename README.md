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
api/            Einzige Vercel Function [route].ts – nimmt alle Anfragen an /api an
middleware.ts   Prüft die Anmeldung für alle Anfragen an /api
lib/            Code für die Functions (u. a. HTTP-Hilfen, Eingabeprüfung)
  router.ts     Verteilt /api/<name> auf lib/routes/<name>.ts
  routes/       Endpunkte – jede Datei ist ein Endpunkt unter /api
  auth/         Anmeldung: Sitzungs-Cookie, Gruppen-Passwort, PIN, Mitglieder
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

Für `vercel dev` braucht es die Vercel CLI (`npm install -g vercel`) und einmalig `vercel login` sowie `vercel link` (bestehendes Projekt wählen). Die Functions lesen dann die Umgebungsvariablen der Vercel-Umgebung *Development*, nicht `.env.local`. Für die Spotify-Anmeldung die App über `http://127.0.0.1:3000` statt `localhost` öffnen. Zusätzlich wird jeder Pull Request auf einem eigenen Preview-Deployment getestet.

## Umgebungsvariablen

Die Functions erhalten ihre Werte aus den Umgebungsvariablen in Vercel (Production, Preview, Development). Für die DB-Skripte `.env.example` nach `.env.local` kopieren und die Werte eintragen. `.env.local` wird nie eingecheckt.

| Variable | Definition |
| --- | --- |
| `MONGODB_URI` | Connection String, Benutzer `medvent_app` (nur `readWrite`) |
| `MONGODB_DB` | Datenbankname – Production: `medvent_prod`, Preview und Development: `medvent_test` |
| `MONGODB_ADMIN_URI` | Connection String, Benutzer `medvent_admin` (`dbAdmin`), nur für `db:setup`/`db:seed`, nur in `.env.local`, nie in Vercel |
| `TMDB_API_KEY` | Zugang TMDB |
| `TICKETMASTER_API_KEY` | Zugang Ticketmaster Discovery API |
| `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` | Zugang Spotify Web API |
| `APP_PASSWORD` | Gemeinsames Gruppen-Passwort aller Mitglieder (erster Schritt der Anmeldung) |
| `SESSION_SECRET` | Zufälliger, langer Schlüssel zum Signieren der Sitzungs-Cookies |

Nach einer Änderung der Variablen in Vercel muss neu deployt werden.

## Datenbank

Collections, Validierungsregeln und Indizes werden per Skript angelegt. Die Skripte lesen `.env.local` und können mehrfach ausgeführt werden.

```bash
npm run db:setup   # Collections, Validierung und Indizes anlegen bzw. aktualisieren
npm run db:seed    # zusätzlich Testdaten einspielen – nur in eine Datenbank mit "test" im Namen
```

Die Testdaten enthalten die Profile Anna, Ben und Clara, alle mit dem PIN `1234`.

Produktionsdatenbank einrichten (PowerShell, ohne Testdaten):

```powershell
$env:MONGODB_DB='medvent_prod'; npm run db:setup; Remove-Item Env:MONGODB_DB
```

## Anmeldung

MedVent verwendet ein zweistufiges Login:

1. **Zugang:** Beim ersten Öffnen das gemeinsame Gruppen-Passwort (`APP_PASSWORD`) eingeben.
2. **Profil:** «Wer bist du?» wählen und den persönlichen 4-stelligen PIN eingeben. Die PINs liegen nur als scrypt-Hash in der Datenbank. Nach 5 falschen PINs ist das Profil 15 Minuten gesperrt.

Die Sitzung steht in einem signierten HttpOnly-Cookie (`medvent_session`, 180 Tage gültig). Wird `APP_PASSWORD` oder `SESSION_SECRET` geändert, müssen sich alle neu anmelden.

Die Middleware ([middleware.ts](middleware.ts)) prüft jede Anfrage an `/api` noch vor dem CDN-Cache. Frei sind nur `/api/health` und `/api/session`. Für `/api/members` reicht das Gruppen-Passwort, alle übrigen Endpunkte verlangen zusätzlich ein gewähltes Profil.

Gibt es noch kein Mitglied, legt die erste Person ihr Profil direkt nach dem Gruppen-Passwort an. Weitere Mitglieder werden unter «Einstellungen» hinzugefügt.

Persönlich pro Profil sind die Favoriten (Filme, Events, Künstler) und die Spotify-Verbindung. Gemeinsam für alle sind die Watchlist mit Abstimmung und die Kinotermine. Auf der Watchlist sieht jede Person alle Stimmen, abstimmen kann sie nur für sich selbst.

## API

Der Hobby-Plan von Vercel erlaubt höchstens 12 Functions pro Deployment, die Middleware zählt mit. Deshalb laufen alle Endpunkte in einer einzigen Function: Vercel leitet `/api/<name>` an `api/[route].ts` weiter, und [lib/router.ts](lib/router.ts) ruft `lib/routes/<name>.ts` auf. Ein neuer Endpunkt ist eine neue Datei in `lib/routes/` und ein Eintrag in `ROUTES`. Die Adressen bleiben gleich.

| Endpunkt | Beschreibung |
| --- | --- |
| `GET /api/health` | Prüft die DB-Verbindung → `{ "status": "ok", "database": "medvent_test", "ms": 42 }`, sonst HTTP 503 |
| `GET /api/session` | Stand der Anmeldung → `{ "access": true, "member": Member \| null }` |
| `POST /api/session` | Gruppen-Passwort, Body `{ "password": "…" }` → Zugang; falsch → HTTP 401 |
| `PUT /api/session` | Profil wählen, Body `{ "memberId": "…", "pin": "1234" }`; falscher PIN → HTTP 401, gesperrt → HTTP 429 |
| `DELETE /api/session[?scope=all]` | Profil wechseln (Zugang bleibt) bzw. ganz abmelden |
| `GET /api/members` | Mitglieder für «Wer bist du?» → `{ "results": Member[] }` |
| `POST /api/members` | Mitglied hinzufügen, Body `{ "name": "…", "pin": "1234" }` → `Member`; Name vergeben → HTTP 409 |
| `PUT /api/members` | Eigenen PIN ändern, Body `{ "currentPin": "…", "newPin": "…" }` |
| `DELETE /api/members?id=<id>` | Mitglied entfernen (nicht das eigene Profil) → `{ "id": "<id>" }` |
| `GET /api/tmdb?q=<Suchbegriff>` | Filme und Serien suchen → `{ "results": Movie[] }` |
| `GET /api/tmdb?list=trending\|now-playing` | Beliebt diese Woche bzw. aktuell im Kino (Schweiz) |
| `GET /api/movies` | Eigene Film-Favoriten und gemeinsame Watchlist, zuletzt geänderte zuerst → `{ "results": TrackedMovie[] }` |
| `PUT /api/movies` | Film auf eine Liste setzen oder von ihr nehmen (Favoriten nur für das eigene Profil), Body `{ "tmdbId": 10, "type": "film\|serie", "list": "favorite\|watchlist", "active": true }` → `{ "movie": Movie }`, beim Entfernen `null`; der Server holt den Film bei TMDB und speichert eine Kopie |
| `PUT /api/movie-votes` | Eigene Stimme zu einem Titel der Watchlist, Body `{ "tmdbId": 10, "type": "film\|serie", "vote": "up\|down\|null" }` → `{ "vote": … }`; `null` nimmt die Stimme zurück, nicht auf der Watchlist → HTTP 404 |
| `GET /api/appointments` | Geplante Kinobesuche ab heute, der nächste zuerst → `{ "results": Appointment[] }` |
| `POST /api/appointments` | Kinobesuch planen, Body `{ "tmdbId": 10, "cinema": "…", "date": "JJJJ-MM-TT", "time": "HH:MM", "memberIds": ["…"] }` → `Appointment`; der Server holt den Filmtitel bei TMDB, Datum in der Vergangenheit oder unbekanntes Mitglied → HTTP 400 |
| `DELETE /api/appointments?id=<id>` | Kinobesuch löschen → `{ "id": "<id>" }` |
| `GET /api/activities` | Letzte Aktivitäten fürs Dashboard, die neueste zuerst → `{ "results": Activity[] }`; Watchlist, Stimmen und Kinobesuche sehen alle, gespeicherte Favoriten nur die Person selbst |
| `GET /api/ticketmaster?q=&city=&from=&to=&category=` | Events in der Schweiz suchen, alle Angaben optional (Datum `JJJJ-MM-TT`, `category` = `music`, `sports` oder `arts`), ohne Angaben die nächsten Events → `{ "results": TmEvent[] }` |
| `GET /api/event-favorites` | Eigene gespeicherte Events, nach Datum → `{ "results": TmEvent[] }` |
| `POST /api/event-favorites` | Event als Favorit speichern, Body `{ "tmEventId": "<id>" }` → `TmEvent`; der Server holt das Event bei Ticketmaster und speichert eine Kopie |
| `DELETE /api/event-favorites?tmEventId=<id>` | Event als Favorit entfernen → `{ "tmEventId": "<id>" }` |
| `GET /api/artist-favorites` | Eigene Lieblingskünstler, alphabetisch → `{ "results": SpotifyArtist[] }` |
| `POST /api/artist-favorites` | Künstler als Favorit speichern, Body `{ "spotifyArtistId": "<id>" }` → `SpotifyArtist`; der Server holt den Künstler bei Spotify und speichert eine Kopie |
| `DELETE /api/artist-favorites?spotifyArtistId=<id>` | Künstler als Favorit entfernen → `{ "spotifyArtistId": "<id>" }` |
| `GET /api/tour-radar?artist=<Name>&artist=…` | Kommende Konzerte der Künstler selbst (ohne Tribute-Bands) weltweit, höchstens 20 Künstler → `{ "results": ArtistTour[] }` |
| `GET /api/spotify-auth?action=login\|logout` | Spotify für das eigene Profil verbinden bzw. trennen; Spotify kehrt nach der Anmeldung an dieselbe Adresse zurück |
| `GET /api/spotify-me` | Meistgehörte Künstler des eigenen Profils → `{ "connected": true, "artists": SpotifyArtist[] }` |
| `GET /api/spotify?q=<Suchbegriff>` | Künstler und Alben suchen → `{ "artists": SpotifyArtist[], "albums": SpotifyAlbum[] }` |
| `GET /api/spotify?list=new-releases` | Neue Alben der letzten zwei Wochen → `{ "results": SpotifyAlbum[] }` |

Antworten der externen Quellen werden 24 Stunden im Vercel-CDN zwischengespeichert. Ist eine Quelle gestört, antwortet der Endpunkt mit HTTP 502 und nennt die Quelle (`{ "error": …, "source": "tmdb" }`). Favoriten werden nie zwischengespeichert; ist die Datenbank gestört, antwortet der Endpunkt mit HTTP 503.

## Spotify verbinden (Tour-Radar)

Für die meistgehörten Künstler verbindet jedes Profil einmal pro Gerät sein Spotify-Konto. Der Server speichert die Verbindung in einem HttpOnly-Cookie pro Profil (`spotify_refresh_<id>`), der Browser sieht das Spotify-Token nie. Einmalig im [Spotify-Dashboard](https://developer.spotify.com/dashboard) der App einrichten:

1. **Redirect URIs** eintragen (exakt, ohne Schrägstrich am Ende):
   - Production: `https://medvent.vercel.app/api/spotify-auth`
   - lokal: `http://127.0.0.1:3000/api/spotify-auth` – lokal deshalb über `http://127.0.0.1:3000` statt `localhost` öffnen, Spotify lässt `localhost` nicht zu
2. **User Management:** jede Person mit ihrer Spotify-E-Mail-Adresse freischalten (im Entwicklungsmodus höchstens 5).

Auf Preview-Deployments funktioniert die Anmeldung nicht, weil sich deren Adresse ändert.

## Tests und Qualität

```bash
npm test           # Unit-Tests
npm run coverage   # Tests mit Coverage (Schwelle 70 %)
npm run lint       # oxlint
npm run build      # Typprüfung und Produktions-Build nach dist/
```

Die CI (GitHub Actions) führt bei jedem Pull Request auf `main` Lint, Tests mit Coverage und Build aus.

## Dokumentation

Sämtliche technische Abschnitte sind in der schriftlichen Dokumentation der Diplomarbeit festgehalten. Es wurde bewusst entschieden, auf GitHub keinen Ordner `/docs` aufzubauen.
