import type { Document } from 'mongodb'
import { MEDIA_KINDS, MEDIA_SOURCES } from '../shared/media.js'
import { ACTIVITY_TYPES, type CollectionName, MEMBER_ID_PATTERN } from './models.js'

// JSON-Schema-Validierung pro Collection
// Angewendet durch npm run db:setup. MongoDB weist danach Dokumente ab, die nicht passen –
// zusätzlich zur Eingabeprüfung in den Functions (validation.ts).

const str = { bsonType: 'string' }
const nonEmpty = { bsonType: 'string', minLength: 1 }
const bool = { bsonType: 'bool' }
const date = { bsonType: 'date' }
const num = { bsonType: 'number' } // int, long, double
const nullableStr = { bsonType: ['string', 'null'] }
const memberId = { bsonType: 'string', pattern: MEMBER_ID_PATTERN }

const movieSnapshot = {
  bsonType: 'object',
  required: ['id', 'title', 'type', 'year', 'genre', 'rating', 'overview', 'posterPath'],
  properties: {
    id: num,
    title: nonEmpty,
    type: { enum: ['film', 'serie'] },
    year: str,
    genre: str,
    rating: num,
    overview: str,
    posterPath: nullableStr,
  },
}

const eventSnapshot = {
  bsonType: 'object',
  required: ['id', 'title', 'date', 'time', 'city', 'venue', 'genre', 'ticketsAvailable', 'url'],
  properties: {
    id: nonEmpty,
    title: nonEmpty,
    date: str,
    time: nullableStr,
    city: str,
    venue: str,
    genre: str,
    ticketsAvailable: bool,
    url: str,
  },
}

const mediaSummary = {
  bsonType: 'object',
  required: ['kind', 'source', 'id', 'title', 'subtitle', 'imageUrl'],
  properties: {
    kind: { enum: [...MEDIA_KINDS] },
    source: { enum: [...MEDIA_SOURCES] },
    id: nonEmpty,
    title: str,
    subtitle: str,
    imageUrl: nullableStr,
  },
}

const schema = (required: string[], properties: Document): Document => ({
  $jsonSchema: { bsonType: 'object', required, properties },
})

export const VALIDATORS: Record<CollectionName, Document> = {
  settings: schema(['_id', 'profile', 'members', 'notifications', 'updatedAt'], {
    _id: { enum: ['app'] },
    profile: {
      bsonType: 'object',
      required: ['displayName', 'email', 'region'],
      properties: { displayName: str, email: str, region: str },
    },
    members: {
      bsonType: 'array',
      // Eindeutige IDs prüft validation.ts (uniqueItems vergleicht nur ganze Objekte)
      items: {
        bsonType: 'object',
        required: ['id', 'name'],
        properties: { id: memberId, name: nonEmpty },
      },
    },
    notifications: {
      bsonType: 'object',
      required: ['tour', 'kino', 'newData'],
      properties: { tour: bool, kino: bool, newData: bool },
    },
    updatedAt: date,
  }),
  movies: schema(['tmdbId', 'snapshot', 'isFavorite', 'isWatchlist', 'votes', 'updatedAt'], {
    tmdbId: num,
    snapshot: movieSnapshot,
    isFavorite: bool,
    isWatchlist: bool,
    // Schlüssel nur gültige Mitglieds-IDs, Wert nur up, down oder null
    votes: {
      bsonType: 'object',
      patternProperties: { [MEMBER_ID_PATTERN]: { enum: ['up', 'down', null] } },
      additionalProperties: false,
    },
    updatedAt: date,
  }),
  appointments: schema(['movieId', 'movieTitle', 'cinema', 'date', 'time', 'memberIds'], {
    movieId: num,
    movieTitle: nonEmpty,
    cinema: nonEmpty,
    date: { bsonType: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
    time: { bsonType: 'string', pattern: '^\\d{2}:\\d{2}$' },
    memberIds: { bsonType: 'array', items: memberId },
  }),
  eventFavorites: schema(['tmEventId', 'snapshot', 'addedAt'], {
    tmEventId: nonEmpty,
    snapshot: eventSnapshot,
    addedAt: date,
  }),
  activities: schema(['type', 'text', 'createdAt'], {
    type: { enum: [...ACTIVITY_TYPES] },
    text: nonEmpty,
    media: mediaSummary,
    createdAt: date,
  }),
}
