import type { CreateIndexesOptions, IndexSpecification } from 'mongodb'
import type { CollectionName } from './models.js'

// Indizes:Jeder Index stützt eine Abfrage oder eine Regel der App.
// Angelegt durch npm run db:setup.

export type IndexDefinition = { key: IndexSpecification; options: CreateIndexesOptions & { name: string } }

export const INDEXES: Record<CollectionName, IndexDefinition[]> = {
  members: [
    { key: { id: 1 }, options: { unique: true, name: 'id_unique' } },
    { key: { name: 1 }, options: { unique: true, name: 'name_unique', collation: { locale: 'de', strength: 2 } } },
  ],
  // Upsert über tmdbId + type
  // (Film und Serie können bei TMDB dieselbe ID haben)
  movies: [{ key: { tmdbId: 1, type: 1 }, options: { unique: true, name: 'tmdbId_type_unique' } }],
  // (Favoriten pro Mitglied: favoriteOf ohne eigenen Index – die Liste ist klein)
  // Kinotermine chronologisch auflisten
  appointments: [{ key: { date: 1, time: 1 }, options: { name: 'date_time' } }],
  // ein Plan pro Event
  concertPlans: [
    { key: { tmEventId: 1 }, options: { unique: true, name: 'tmEventId_unique' } },
    { key: { 'event.date': 1, 'event.time': 1 }, options: { name: 'event_date_time' } },
  ],
  // Favoriten eines Mitglieds: Upsert und Löschen über memberId + tmEventId – eindeutig; nach Datum auflisten
  eventFavorites: [
    { key: { memberId: 1, tmEventId: 1 }, options: { unique: true, name: 'memberId_tmEventId_unique' } },
    { key: { memberId: 1, 'event.date': 1 }, options: { name: 'memberId_event_date' } },
  ],
  // Favoriten eines Mitglieds: Upsert und Löschen über memberId + spotifyArtistId – eindeutig; alphabetisch auflisten
  artistFavorites: [
    { key: { memberId: 1, spotifyArtistId: 1 }, options: { unique: true, name: 'memberId_spotifyArtistId_unique' } },
    { key: { memberId: 1, 'artist.name': 1 }, options: { name: 'memberId_artist_name' } },
  ],
  // neueste Aktivitäten zuerst (Dashboard)
  activities: [{ key: { createdAt: -1 }, options: { name: 'createdAt_desc' } }],
}
