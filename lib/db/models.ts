import type { ObjectId } from 'mongodb'
import type { Movie, TmEvent } from '../../shared/media.js'

// Dokumenttypen aller Collections – an einer Stelle statt verteilt in den Functions.
// Datenbank: MONGODB_DB (siehe db.ts). Validierung in der DB: schema.ts. Eingabeprüfung: validation.ts.
// Filme: gespeichert werden nur IDs und eigene Daten (Favorit, Stimmen), Titel und Bilder kommen live von TMDB.
// Events: gemerkte Events werden als Kopie gespeichert, damit die Anzeige ohne Ticketmaster auskommt.

export const COLLECTIONS = {
  settings: 'settings',
  movies: 'movies',
  appointments: 'appointments',
  eventFavorites: 'eventFavorites',
  activities: 'activities',
} as const
export type CollectionName = keyof typeof COLLECTIONS

/**
 * Erlaubte Zeichen einer Mitglieds-ID. Die ID wird als Schlüssel in movies.votes verwendet;
 * Punkt und $ würden dort als Pfad bzw. Operator gelesen und sind darum ausgeschlossen.
 */
export const MEMBER_ID_PATTERN = '^[A-Za-z0-9_-]{1,64}$'

/**
 * Erlaubte Zeichen einer Ticketmaster-ID. Verhindert, dass über die ID ein anderer Pfad
 * der Ticketmaster-API aufgerufen wird.
 */
export const TM_EVENT_ID_PATTERN = '^[A-Za-z0-9_-]{1,64}$'

export type Member = {
  id: string // fest, ändert sich beim Umbenennen nicht
  name: string
}

export type Vote = 'up' | 'down'

/** settings – genau ein Dokument mit _id "app": Profil, Mitglieder, Benachrichtigungen */
export type SettingsDoc = {
  _id: 'app'
  profile: { displayName: string; email: string; region: string }
  members: Member[]
  notifications: { tour: boolean; kino: boolean; newData: boolean }
  updatedAt: Date
}

/** movies – Favoriten, gemeinsame Watchlist und Abstimmung in einem Dokument pro TMDB-Titel */
export type MovieDoc = {
  _id?: ObjectId
  tmdbId: number
  // Film und Serie haben bei TMDB getrennte ID-Bereiche – erst tmdbId + type ist eindeutig
  // (Index tmdbId_type_unique) und bestimmt den Endpunkt zum Nachladen (/movie oder /tv).
  type: Movie['type']
  isFavorite: boolean
  isWatchlist: boolean
  votes: Record<string, Vote | null> // Schlüssel = Member.id
  updatedAt: Date
}

/** appointments – geplante Kinobesuche */
export type AppointmentDoc = {
  _id?: ObjectId
  movieId: number // TMDB-ID (= movies.tmdbId, falls der Titel dort gespeichert ist)
  movieTitle: string // Kopie, damit die Terminliste ohne TMDB-Abfrage auskommt
  cinema: string
  date: string // YYYY-MM-DD (input type="date")
  time: string // HH:MM (input type="time")
  memberIds: string[] // Member.id der Teilnehmenden
}

/** eventFavorites – gemerkte Ticketmaster-Events */
export type EventFavoriteDoc = {
  _id?: ObjectId
  tmEventId: string // eindeutig (Index tmEventId_unique)
  event: TmEvent // Kopie vom Zeitpunkt des Merkens
  addedAt: Date
}

export const ACTIVITY_TYPES = [
  'movie_favorite',
  'movie_watchlist',
  'movie_vote',
  'appointment_created',
  'event_favorite',
] as const
export type ActivityType = (typeof ACTIVITY_TYPES)[number]

/** activities – Verlauf für das Dashboard */
export type ActivityDoc = {
  _id?: ObjectId
  type: ActivityType
  text: string
  createdAt: Date
}
