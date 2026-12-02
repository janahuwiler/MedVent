import type { ObjectId } from 'mongodb'
import type { Member } from '../../shared/auth.js'
import type { Movie, SpotifyArtist, TmEvent } from '../../shared/media.js'

// Dokumenttypen aller Collections – an einer Stelle statt verteilt in den Functions.
// Datenbank: MONGODB_DB (siehe db.ts). Validierung in der DB: schema.ts. Eingabeprüfung: ../validation.ts.
// Gemerkte Filme, Events und Künstler werden als Kopie gespeichert, damit die Anzeige ohne TMDB bzw.
// Ticketmaster auskommt. Suchergebnisse werden nie gespeichert.

export const COLLECTIONS = {
  settings: 'settings',
  members: 'members',
  movies: 'movies',
  appointments: 'appointments',
  eventFavorites: 'eventFavorites',
  artistFavorites: 'artistFavorites',
  activities: 'activities',
} as const
export type CollectionName = keyof typeof COLLECTIONS

/**
 * Erlaubte Zeichen einer Mitglieds-ID. Die ID wird als Schlüssel in movies.votes verwendet;
 * Punkt und $ würden dort als Pfad bzw. Operator gelesen und sind darum ausgeschlossen.
 */
export const MEMBER_ID_PATTERN = '^[A-Za-z0-9_-]{1,64}$'

export type Vote = 'up' | 'down'

/** settings – genau ein Dokument mit _id "app": Profil und Benachrichtigungen */
export type SettingsDoc = {
  _id: 'app'
  profile: { displayName: string; email: string; region: string }
  notifications: { tour: boolean; kino: boolean; newData: boolean }
  updatedAt: Date
}

/** members – Familienmitglieder mit persönlichem PIN (Profilauswahl nach dem Gruppen-Passwort) */
export type MemberDoc = Member & {
  _id?: ObjectId
  pinHash: string // scrypt, nie der PIN selbst (siehe lib/auth/secrets.ts)
  email: string | null // für spätere Benachrichtigungen, noch ohne Eingabe in der App
  failedPinAttempts: number
  pinLockedUntil: Date | null // nach zu vielen falschen PINs gesperrt
  createdAt: Date
}

/** movies – persönliche Favoriten, gemeinsame Watchlist und Abstimmung in einem Dokument pro TMDB-Titel */
export type MovieDoc = {
  _id?: ObjectId
  tmdbId: number
  // Film und Serie haben bei TMDB getrennte ID-Bereiche – erst tmdbId + type ist eindeutig
  // (Index tmdbId_type_unique).
  type: Movie['type']
  movie: Movie // Kopie vom Zeitpunkt des Merkens
  favoriteOf: string[] // Member.id aller, die den Titel als Favorit gemerkt haben
  isWatchlist: boolean // gemeinsam für alle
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

/** eventFavorites – gemerkte Ticketmaster-Events, pro Mitglied */
export type EventFavoriteDoc = {
  _id?: ObjectId
  memberId: string // Member.id
  tmEventId: string // pro Mitglied eindeutig (Index memberId_tmEventId_unique)
  event: TmEvent // Kopie vom Zeitpunkt des Merkens
  addedAt: Date
}

/** artistFavorites – gemerkte Spotify-Künstler pro Mitglied, Grundlage für den Tour-Radar */
export type ArtistFavoriteDoc = {
  _id?: ObjectId
  memberId: string // Member.id
  spotifyArtistId: string // pro Mitglied eindeutig (Index memberId_spotifyArtistId_unique)
  artist: SpotifyArtist // Kopie vom Zeitpunkt des Merkens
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
