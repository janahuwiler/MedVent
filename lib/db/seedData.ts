import type { Member } from '../../shared/auth.js'
import type { Movie, TmEvent } from '../../shared/media.js'
import { hashPin } from '../auth/secrets.js'
import type {
  ActivityDoc,
  ArtistFavoriteDoc,
  AppointmentDoc,
  ConcertPlanDoc,
  EventFavoriteDoc,
  MemberDoc,
  MovieDoc,
} from './models.js'

// Testdaten – keine echten Personendaten.
// Werden nur in eine Test-Datenbank geschrieben (Sperre in scripts/db-setup.ts).
// Die TMDB-IDs sind echt, damit sich die Kopien bei TMDB aktualisieren lassen.

export const SEED_PIN = '1234'

export type SeedData = {
  members: MemberDoc[]
  movies: MovieDoc[]
  appointments: AppointmentDoc[]
  concertPlans: ConcertPlanDoc[]
  eventFavorites: EventFavoriteDoc[]
  artistFavorites: ArtistFavoriteDoc[]
  activities: ActivityDoc[]
}

export function buildSeed(now = new Date()): SeedData {
  const anna: Member = { id: 'm-anna', name: 'Anna' }
  const ben: Member = { id: 'm-ben', name: 'Ben' }
  const clara: Member = { id: 'm-clara', name: 'Clara' }

  const insideOut: Movie = {
    id: 1022789,
    title: 'Alles steht Kopf 2',
    type: 'film',
    year: '2024',
    genre: 'Animation',
    rating: 7.6,
    overview: '',
    posterPath: null,
  }
  const dune: Movie = { ...insideOut, id: 693134, title: 'Dune: Part Two', genre: 'Science Fiction', rating: 8.1 }
  const concert: TmEvent = {
    id: 'TEST-EVENT-1',
    title: 'Testkonzert',
    date: '2026-12-12',
    time: '20:00:00',
    city: 'Zürich',
    venue: 'Testhalle',
    genre: 'Pop',
    ticketsAvailable: true,
    url: '',
  }

  return {
    members: [anna, ben, clara].map((member) => ({
      ...member,
      pinHash: hashPin(SEED_PIN),
      email: member === anna ? 'anna@example.com' : null,
      failedPinAttempts: 0,
      pinLockedUntil: null,
      createdAt: now,
    })),
    movies: [
      {
        tmdbId: insideOut.id,
        type: insideOut.type,
        movie: insideOut,
        favoriteOf: [anna.id, clara.id],
        isWatchlist: true,
        votes: { [anna.id]: 'up', [ben.id]: 'up', [clara.id]: null },
        updatedAt: now,
      },
      {
        tmdbId: dune.id,
        type: dune.type,
        movie: dune,
        favoriteOf: [],
        isWatchlist: true,
        votes: { [anna.id]: 'down', [ben.id]: 'up' },
        updatedAt: now,
      },
    ],
    appointments: [
      {
        movieId: dune.id,
        movieTitle: dune.title,
        cinema: 'Testkino',
        date: '2026-12-12',
        time: '19:30',
        memberIds: [anna.id, ben.id],
      },
    ],
    concertPlans: [{ tmEventId: concert.id, event: concert, memberIds: [anna.id, clara.id], createdAt: now }],
    eventFavorites: [
      { memberId: anna.id, tmEventId: concert.id, event: concert, addedAt: now },
      { memberId: ben.id, tmEventId: concert.id, event: concert, addedAt: now },
    ],
    artistFavorites: [
      {
        memberId: anna.id,
        spotifyArtistId: '4gzpq5DPGxSnKTe4SA8HAU',
        artist: {
          id: '4gzpq5DPGxSnKTe4SA8HAU',
          name: 'Coldplay',
          imageUrl: null,
          url: 'https://open.spotify.com/artist/4gzpq5DPGxSnKTe4SA8HAU',
        },
        addedAt: now,
      },
    ],
    activities: [
      { type: 'movie_watchlist', memberId: anna.id, text: `hat ${dune.title} auf die Watchlist gesetzt`, createdAt: now },
      { type: 'movie_vote_up', memberId: ben.id, text: `hat für ${dune.title} gestimmt`, createdAt: now },
      { type: 'event_favorite', memberId: anna.id, text: `hat ${concert.title} als Favorit gespeichert`, createdAt: now },
    ],
  }
}
