import type { TmEvent } from '../../shared/media.js'
import type { ActivityDoc, AppointmentDoc, EventFavoriteDoc, Member, MovieDoc, SettingsDoc } from './models.js'

// Testdaten – keine echten Personendaten.
// Werden nur in eine Test-Datenbank geschrieben (Sperre in scripts/db-setup.ts).
// Die TMDB-IDs sind echt, damit die App die Titel live nachladen kann.

export type SeedData = {
  settings: SettingsDoc[]
  movies: MovieDoc[]
  appointments: AppointmentDoc[]
  eventFavorites: EventFavoriteDoc[]
  activities: ActivityDoc[]
}

export function buildSeed(now = new Date()): SeedData {
  const anna: Member = { id: 'm-anna', name: 'Anna' }
  const ben: Member = { id: 'm-ben', name: 'Ben' }
  const clara: Member = { id: 'm-clara', name: 'Clara' }

  const insideOut = { tmdbId: 1022789, title: 'Alles steht Kopf 2' }
  const dune = { tmdbId: 693134, title: 'Dune: Part Two' }
  const concert: TmEvent = {
    id: 'TEST-EVENT-1',
    title: 'Testkonzert',
    date: '2026-12-12',
    time: '20:00:00',
    city: 'Zürich',
    venue: 'Testhalle',
    address: '',
    genre: 'Pop',
    ticketsAvailable: true,
    url: '',
    imageUrl: null,
    description: '',
  }

  return {
    settings: [
      {
        _id: 'app',
        profile: { displayName: 'Anna Test', email: 'anna@example.com', region: 'Schweiz' },
        members: [anna, ben, clara],
        notifications: { tour: true, kino: true, newData: false },
        updatedAt: now,
      },
    ],
    movies: [
      {
        tmdbId: insideOut.tmdbId,
        type: 'film',
        isFavorite: true,
        isWatchlist: true,
        votes: { [anna.id]: 'up', [ben.id]: 'up', [clara.id]: null },
        updatedAt: now,
      },
      {
        tmdbId: dune.tmdbId,
        type: 'film',
        isFavorite: false,
        isWatchlist: true,
        votes: { [anna.id]: 'down', [ben.id]: 'up' },
        updatedAt: now,
      },
    ],
    appointments: [
      {
        movieId: dune.tmdbId,
        movieTitle: dune.title,
        cinema: 'Testkino',
        date: '2026-12-12',
        time: '19:30',
        memberIds: [anna.id, ben.id],
      },
    ],
    eventFavorites: [{ tmEventId: concert.id, event: concert, addedAt: now }],
    activities: [
      { type: 'movie_watchlist', text: `${dune.title} zur gemeinsamen Watchlist hinzugefügt`, createdAt: now },
      { type: 'movie_vote', text: `${ben.name} hat für ${dune.title} zugestimmt`, createdAt: now },
      { type: 'event_favorite', text: `${concert.title} zu Event-Favoriten hinzugefügt`, createdAt: now },
    ],
  }
}
