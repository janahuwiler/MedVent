import type { CreateIndexesOptions, IndexSpecification } from 'mongodb'
import type { CollectionName } from './models.js'

// Indizes:Jeder Index stützt eine Abfrage oder eine Regel der App.
// Angelegt durch npm run db:setup.

export type IndexDefinition = { key: IndexSpecification; options: CreateIndexesOptions & { name: string } }

export const INDEXES: Record<CollectionName, IndexDefinition[]> = {
  // nur ein Dokument mit _id "app" – der Standard-Index auf _id genügt
  settings: [],
  // Profil über die feste ID finden;
  members: [
    { key: { id: 1 }, options: { unique: true, name: 'id_unique' } },
    { key: { name: 1 }, options: { unique: true, name: 'name_unique', collation: { locale: 'de', strength: 2 } } },
  ],
  // Upsert über tmdbId + type – eindeutig, damit gleichzeitige Klicks keine Duplikate erzeugen
  // (Film und Serie können bei TMDB dieselbe ID haben)
  movies: [{ key: { tmdbId: 1, type: 1 }, options: { unique: true, name: 'tmdbId_type_unique' } }],
  // Kinotermine chronologisch auflisten
  appointments: [{ key: { date: 1, time: 1 }, options: { name: 'date_time' } }],
  // Upsert und Löschen über tmEventId – eindeutig
  eventFavorites: [{ key: { tmEventId: 1 }, options: { unique: true, name: 'tmEventId_unique' } }],
  // Upsert und Löschen über spotifyArtistId – eindeutig; alphabetisch auflisten
  artistFavorites: [
    { key: { spotifyArtistId: 1 }, options: { unique: true, name: 'spotifyArtistId_unique' } },
    { key: { 'artist.name': 1 }, options: { name: 'artist_name' } },
  ],
  // neueste Aktivitäten zuerst (Dashboard)
  activities: [{ key: { createdAt: -1 }, options: { name: 'createdAt_desc' } }],
}
