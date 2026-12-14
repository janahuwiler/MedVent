import type { ObjectId } from 'mongodb'
import type { Member } from '../../shared/auth.js'
import { ACTIVITY_TYPES, type ActivityType, type Movie, type SpotifyArtist, type TmEvent, type Vote } from '../../shared/media.js'

// Dokumenttypen aller Collections
// Datenbank: MONGODB_DB (siehe db.ts). Validierung in der DB: schema.ts. Eingabeprüfung: ../validation.ts.

export const COLLECTIONS = {
  members: 'members',
  movies: 'movies',
  appointments: 'appointments',
  concertPlans: 'concertPlans',
  eventFavorites: 'eventFavorites',
  artistFavorites: 'artistFavorites',
  activities: 'activities',
} as const
export type CollectionName = keyof typeof COLLECTIONS

/**
 * Erlaubte Zeichen einer Mitglieds-ID
 * Punkt und $ würden dort als Pfad bzw. Operator gelesen und sind darum ausgeschlossen.
 */
export const MEMBER_ID_PATTERN = '^[A-Za-z0-9_-]{1,64}$'

export type { Vote }

/** members – Mitglieder (Familie und Freunde) mit persönlichem PIN (Profilauswahl nach dem gemeinsamen Passwort) */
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
  type: Movie['type']
  movie: Movie // Kopie vom Zeitpunkt des Speicherns
  favoriteOf: string[] // Member.id aller, die den Titel als Favorit gespeichert haben
  isWatchlist: boolean // gemeinsam für alle
  votes: Record<string, Vote | null> // Schlüssel = Member.id
  updatedAt: Date
}

/** appointments – geplante Kinobesuche */
export type AppointmentDoc = {
  _id?: ObjectId
  movieId: number // TMDB-ID (= movies.tmdbId, falls der Titel dort gespeichert ist)
  movieTitle: string
  cinema: string
  date: string // YYYY-MM-DD (input type="date")
  time: string // HH:MM (input type="time")
  memberIds: string[] // Member.id der Teilnehmenden
}

/** concertPlans – geplante Konzerte */
export type ConcertPlanDoc = {
  _id?: ObjectId
  tmEventId: string // eindeutig (Index tmEventId_unique)
  event: TmEvent // Kopie vom Zeitpunkt des Planens
  memberIds: string[] // Member.id der Teilnehmenden
  createdAt: Date
}

/** eventFavorites – gespeicherte Ticketmaster-Events, pro Mitglied */
export type EventFavoriteDoc = {
  _id?: ObjectId
  memberId: string // Member.id
  tmEventId: string // pro Mitglied eindeutig (Index memberId_tmEventId_unique)
  event: TmEvent // Kopie vom Zeitpunkt des Speicherns
  addedAt: Date
}

/** artistFavorites – gespeicherte Spotify-Künstler pro Mitglied, Grundlage für den Tour-Radar */
export type ArtistFavoriteDoc = {
  _id?: ObjectId
  memberId: string // Member.id
  spotifyArtistId: string // pro Mitglied eindeutig
  artist: SpotifyArtist
  addedAt: Date
}

export { ACTIVITY_TYPES, type ActivityType }

/** activities – Verlauf für das Dashboard */
export type ActivityDoc = {
  _id?: ObjectId
  type: ActivityType
  memberId: string
  text: string
  createdAt: Date
}
