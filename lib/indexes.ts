import type { CreateIndexesOptions, IndexSpecification } from 'mongodb'
import type { CollectionName } from './models.js'

// Indizes:Jeder Index stützt eine Abfrage oder eine Regel der App.
// Angelegt durch npm run db:setup.

export type IndexDefinition = { key: IndexSpecification; options: CreateIndexesOptions & { name: string } }

export const INDEXES: Record<CollectionName, IndexDefinition[]> = {
  // nur ein Dokument mit _id "app" – der Standard-Index auf _id genügt
  settings: [],
  // Upsert über tmdbId – eindeutig, damit gleichzeitige Klicks keine Duplikate erzeugen
  movies: [{ key: { tmdbId: 1 }, options: { unique: true, name: 'tmdbId_unique' } }],
  // Kinotermine chronologisch auflisten
  appointments: [{ key: { date: 1, time: 1 }, options: { name: 'date_time' } }],
  // Upsert und Löschen über tmEventId – eindeutig
  eventFavorites: [{ key: { tmEventId: 1 }, options: { unique: true, name: 'tmEventId_unique' } }],
  // neueste Aktivitäten zuerst (Dashboard)
  activities: [{ key: { createdAt: -1 }, options: { name: 'createdAt_desc' } }],
}
