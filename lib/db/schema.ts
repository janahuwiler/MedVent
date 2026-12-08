import type { Document } from 'mongodb'
import { ACTIVITY_TYPES, type CollectionName, MEMBER_ID_PATTERN } from './models.js'

// JSON-Schema-Validierung pro Collection
// Angewendet durch npm run db:setup. MongoDB weist danach Dokumente ab, die nicht passen –
// zusätzlich zur Eingabeprüfung in den Functions (../validation.ts).

const str = { bsonType: 'string' }
const nonEmpty = { bsonType: 'string', minLength: 1 }
const bool = { bsonType: 'bool' }
const date = { bsonType: 'date' }
const num = { bsonType: 'number' } // int, long, double
const memberId = { bsonType: 'string', pattern: MEMBER_ID_PATTERN }

const schema = (required: string[], properties: Document): Document => ({
  $jsonSchema: { bsonType: 'object', required, properties },
})

export const VALIDATORS: Record<CollectionName, Document> = {
  settings: schema(['_id', 'profile', 'notifications', 'updatedAt'], {
    _id: { enum: ['app'] },
    profile: {
      bsonType: 'object',
      required: ['displayName', 'email', 'region'],
      properties: { displayName: str, email: str, region: str },
    },
    notifications: {
      bsonType: 'object',
      required: ['tour', 'kino', 'newData'],
      properties: { tour: bool, kino: bool, newData: bool },
    },
    updatedAt: date,
  }),
  members: schema(['id', 'name', 'pinHash', 'email', 'failedPinAttempts', 'pinLockedUntil', 'createdAt'], {
    id: memberId,
    name: { bsonType: 'string', minLength: 1, maxLength: 30 },
    // nur ein scrypt-Hash, nie ein PIN im Klartext
    pinHash: { bsonType: 'string', pattern: '^scrypt\\$' },
    email: { bsonType: ['string', 'null'] },
    failedPinAttempts: { bsonType: 'int', minimum: 0 },
    pinLockedUntil: { bsonType: ['date', 'null'] },
    createdAt: date,
  }),
  movies: schema(['tmdbId', 'type', 'movie', 'favoriteOf', 'isWatchlist', 'votes', 'updatedAt'], {
    tmdbId: num,
    type: { enum: ['film', 'serie'] },
    // Kopie des Films (Movie)
    movie: {
      bsonType: 'object',
      required: ['id', 'title', 'type', 'year', 'genre', 'rating', 'overview'],
      properties: {
        id: num,
        title: nonEmpty,
        type: { enum: ['film', 'serie'] },
        year: str,
        genre: str,
        rating: num,
        overview: str,
      },
    },
    // ohne Doppelte: die App ergänzt nur mit $addToSet
    favoriteOf: { bsonType: 'array', items: memberId },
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
  eventFavorites: schema(['memberId', 'tmEventId', 'event', 'addedAt'], {
    memberId,
    tmEventId: nonEmpty,
    // Kopie des Events (TmEvent)
    event: {
      bsonType: 'object',
      required: ['id', 'title', 'date', 'city', 'venue', 'ticketsAvailable', 'url'],
      properties: {
        id: nonEmpty,
        title: nonEmpty,
        date: str,
        city: str,
        venue: str,
        ticketsAvailable: bool,
        url: str,
      },
    },
    addedAt: date,
  }),
  artistFavorites: schema(['memberId', 'spotifyArtistId', 'artist', 'addedAt'], {
    memberId,
    spotifyArtistId: nonEmpty,
    // Kopie des Künstlers (SpotifyArtist)
    artist: {
      bsonType: 'object',
      required: ['id', 'name', 'url'],
      properties: { id: nonEmpty, name: nonEmpty, url: str },
    },
    addedAt: date,
  }),
  activities: schema(['type', 'memberId', 'text', 'createdAt'], {
    type: { enum: [...ACTIVITY_TYPES] },
    memberId,
    text: nonEmpty,
    createdAt: date,
  }),
}
