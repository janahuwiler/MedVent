# MedVent

Medienverwaltung für Filme, Musik und Events mit gemeinsamer Planung in der Familie und unter Freunden. MedVent ist im Rahmen der Diplomarbeit im Lehrgang Informatik an der ZbW entstanden.

**Live:** https://medvent.vercel.app – Passwort und PIN werden separat abgegeben.

| Bereich | Datenquelle |
| --- | --- |
| Filme & Serien | TMDB |
| Musik | Spotify |
| Events | Ticketmaster |

## Technologie

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, React Router
- **Backend:** Vercel Functions (Region Frankfurt), Eingabeprüfung mit Zod
- **Datenbank:** MongoDB Atlas
- **Qualität:** Vitest, oxlint, GitHub Actions
- **Deployment:** Vercel

## Projektstruktur

```
src/            Frontend (React)
  api/          Aufruf der eigenen Functions unter /api
  components/   Wiederverwendbare Bausteine (Bereichsgerüst mit Registern, Karten, Hinweise)
  hooks/        Daten laden, verzögerte Suche beim Tippen
  layout/       Grundlayout und Navigation
  pages/        Seiten; ein Ordner pro Bereich (movies, events, music)
  testing/      Hilfsfunktionen für Tests
  utils/        Formatierung (z. B. Datum)
api/            Einzige Vercel Function [route].ts – nimmt alle Anfragen an /api an
middleware.ts   Prüft die Anmeldung für alle Anfragen an /api
lib/            Code für die Functions
  router.ts     Verteilt /api/<name> auf lib/routes/<name>.ts
  routes/       Endpunkte – jede Datei ist ein Endpunkt unter /api
  auth/         Anmeldung: Sitzungs-Cookie, gemeinsames Passwort, PIN, Mitglieder
  db/           DB-Verbindung, Datenmodell, Schema, Indizes, Testdaten
  movies/       TMDB: API aufrufen und Antwort ins eigene Modell übersetzen
  events/       Ticketmaster: API aufrufen und Antwort ins eigene Modell übersetzen
  music/        Spotify: API aufrufen und Antwort ins eigene Modell übersetzen
  activities/   Aktivitätsverlauf fürs Dashboard
  testing/      Hilfsfunktionen für Tests
shared/         Gemeinsames Medienmodell für Frontend und Functions
scripts/        Skripte zum Einrichten der Datenbank
```

## Lokal starten

Voraussetzung: Node.js 26 (siehe `.nvmrc`) und die Vercel CLI (`npm install -g vercel`).

```bash
npm install     # Abhängigkeiten installieren
vercel login    # einmalig
vercel link     # einmalig, bestehendes Projekt wählen
vercel dev      # Frontend und Functions auf http://localhost:3000
```

- `vercel dev` liest die Umgebungsvariablen der Vercel-Umgebung *Development*, nicht `.env.local`.
- `npm run dev` startet nur das Frontend (http://localhost:5173), ohne `/api` und damit ohne Daten.
- Für die Spotify-Anmeldung die App über `http://127.0.0.1:3000` statt `localhost` öffnen.
- Jeder Pull Request erhält zusätzlich ein eigenes Preview-Deployment.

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
| `APP_PASSWORD` | Gemeinsames Passwort aller Mitglieder (erster Schritt der Anmeldung) |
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

1. **Zugang:** Beim ersten Öffnen das gemeinsame Passwort (`APP_PASSWORD`) eingeben.
2. **Profil:** «Wer bist du?» wählen und den persönlichen 4-stelligen PIN eingeben. Die PINs liegen nur als scrypt-Hash in der Datenbank. Nach 5 falschen PINs ist das Profil 15 Minuten gesperrt.

Die Sitzung steht in einem signierten HttpOnly-Cookie (`medvent_session`, 180 Tage gültig). Wird `APP_PASSWORD` oder `SESSION_SECRET` geändert, müssen sich alle neu anmelden.

Gibt es noch kein Mitglied, legt die erste Person ihr Profil direkt nach dem gemeinsamen Passwort an. Weitere Mitglieder werden unter «Einstellungen» hinzugefügt.

Persönlich pro Profil sind die Favoriten (Filme, Events, Künstler) und die Spotify-Verbindung. Gemeinsam für alle sind die Watchlist mit Abstimmung, die Kinobesuche und die geplanten Events.

## API

Alle Endpunkte laufen in einer einzigen Function, weil der Hobby-Plan von Vercel höchstens 12 Functions erlaubt: Vercel leitet `/api/<name>` an `api/[route].ts` weiter, und [lib/router.ts](lib/router.ts) ruft `lib/routes/<name>.ts` auf. Ein neuer Endpunkt ist eine neue Datei in `lib/routes/` und ein Eintrag in `ROUTES`.

Die [Middleware](middleware.ts) prüft jede Anfrage noch vor dem CDN-Cache. Frei sind nur `health` und `session`, für `members` reicht das gemeinsame Passwort, alle übrigen Endpunkte verlangen ein gewähltes Profil.

| Endpunkt `/api/…` | Methoden | Zweck |
| --- | --- | --- |
| `health` | GET | DB-Verbindung prüfen |
| `session` | GET, POST, PUT, DELETE | Anmeldung: Passwort, Profil wählen, abmelden |
| `members` | GET, POST, PUT, DELETE | Mitglieder verwalten, eigenen PIN ändern |
| `tmdb` | GET | Filme und Serien suchen, Trends, aktuell im Kino (Schweiz) |
| `movies` | GET, PUT | Film-Favoriten und gemeinsame Watchlist |
| `movie-votes` | PUT | Eigene Stimme auf der Watchlist |
| `appointments` | GET, POST, PUT, DELETE | Kino-Planer mit «Bin dabei» |
| `ticketmaster` | GET | Events in der Schweiz suchen (Stadt, Zeitraum, Kategorie) |
| `event-favorites` | GET, POST, DELETE | Eigene Event-Favoriten |
| `event-plans` | GET, POST, PUT, DELETE | Event-Planer mit «Bin dabei» |
| `spotify` | GET | Künstler und Alben suchen, neue Releases |
| `artist-favorites` | GET, POST, DELETE | Eigene Lieblingskünstler |
| `spotify-auth` | GET | Spotify für das eigene Profil verbinden bzw. trennen |
| `spotify-me` | GET | Meistgehörte Künstler des eigenen Profils |
| `tour-radar` | GET | Kommende Konzerte der Künstler, optional nach Land gefiltert |
| `activities` | GET | Letzte Aktivitäten fürs Dashboard |

Parameter, Body und Antworten stehen im Kopfkommentar der jeweiligen Datei in `lib/routes/`.

Antworten der externen Quellen werden 24 Stunden im Vercel-CDN zwischengespeichert. Ist eine Quelle gestört, antwortet der Endpunkt mit HTTP 502 und nennt die Quelle. Ist die Datenbank gestört, antwortet er mit HTTP 503.

## Spotify verbinden (Tour-Radar)

Für die meistgehörten Künstler verbindet jedes Profil einmal pro Gerät sein Spotify-Konto. Der Server speichert die Verbindung in einem HttpOnly-Cookie pro Profil, der Browser sieht das Spotify-Token nie. Einmalig im [Spotify-Dashboard](https://developer.spotify.com/dashboard) einrichten:

1. **Redirect URIs** eintragen (exakt, ohne Schrägstrich am Ende):
   - Production: `https://medvent.vercel.app/api/spotify-auth`
   - lokal: `http://127.0.0.1:3000/api/spotify-auth` (Spotify lässt `localhost` nicht zu)
2. **User Management:** jede Person mit ihrer Spotify-E-Mail-Adresse freischalten (im Entwicklungsmodus höchstens 5).

Nur freigeschaltete Konten können sich verbinden. Auf Preview-Deployments funktioniert die Anmeldung nicht, weil sich deren Adresse ändert.

## Tests und Qualität

```bash
npm test           # Unit-Tests
npm run coverage   # Tests mit Coverage (Schwelle 70 %)
npm run lint       # oxlint
npm run build      # Typprüfung und Produktions-Build nach dist/
```

Die CI (GitHub Actions) prüft bei jedem Pull Request auf `main`, dass keine `.env`-Dateien eingecheckt sind, und führt Lint, Tests mit Coverage und Build aus.

## Dokumentation

Konzept, Architektur, Entscheide und Tests sind in der schriftlichen Dokumentation der Diplomarbeit festgehalten. Auf GitHub gibt es deshalb bewusst keinen Ordner `/docs`.
