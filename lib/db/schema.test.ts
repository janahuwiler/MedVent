// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { COLLECTIONS, type CollectionName } from './models.js'
import { VALIDATORS } from './schema.js'
import { checkJsonSchema } from '../testing/checkJsonSchema.js'

const validate = (name: CollectionName, doc: unknown) => checkJsonSchema(VALIDATORS[name].$jsonSchema, doc)

const now = new Date()

// Je ein gültiges Beispiel pro Collection
const examples: Record<CollectionName, Record<string, unknown>> = {
  members: {
    id: 'm1',
    name: 'Anna',
    pinHash: 'scrypt$c2FsdA$aGFzaA',
    email: null,
    failedPinAttempts: 0,
    pinLockedUntil: null,
    createdAt: now,
  },
  movies: {
    tmdbId: 693134,
    type: 'film',
    movie: {
      id: 693134,
      title: 'Dune: Part Two',
      type: 'film',
      year: '2024',
      genre: 'Science Fiction',
      rating: 8.1,
      overview: '',
      posterPath: null,
    },
    favoriteOf: ['m1'],
    isWatchlist: false,
    votes: { m1: 'up', m2: null },
    updatedAt: now,
  },
  appointments: {
    movieId: 693134,
    movieTitle: 'Dune: Part Two',
    cinema: 'Kino',
    date: '2026-12-12',
    time: '19:30',
    memberIds: ['m1'],
  },
  concertPlans: {
    tmEventId: 'e1',
    event: { id: 'e1', title: 'Konzert', date: '2026-12-12', city: 'Zürich', venue: 'Hallenstadion', ticketsAvailable: true, url: '' },
    memberIds: ['m1'],
    createdAt: now,
  },
  eventFavorites: {
    memberId: 'm1',
    tmEventId: 'e1',
    event: {
      id: 'e1',
      title: 'Konzert',
      date: '2026-12-12',
      city: 'Zürich',
      venue: 'Hallenstadion',
      ticketsAvailable: true,
      url: '',
    },
    addedAt: now,
  },
  artistFavorites: {
    memberId: 'm1',
    spotifyArtistId: '4gzpq5DPGxSnKTe4SA8HAU',
    artist: { id: '4gzpq5DPGxSnKTe4SA8HAU', name: 'Coldplay', imageUrl: null, url: '' },
    addedAt: now,
  },
  activities: { type: 'movie_vote_up', memberId: 'm-anna', text: 'hat für Dune gestimmt', createdAt: now },
}

describe('Schema-Validierung', () => {
  it('hat für jede Collection eine Validierung', () => {
    for (const name of Object.keys(COLLECTIONS) as CollectionName[]) expect(VALIDATORS[name]).toBeDefined()
  })

  it.each(Object.keys(examples) as CollectionName[])('akzeptiert ein gültiges Dokument in %s', (name) => {
    expect(validate(name, examples[name])).toEqual([])
  })

  it('weist eine ungültige Stimme und eine ungültige Mitglieds-ID ab', () => {
    expect(validate('movies', { ...examples.movies, votes: { m1: 'vielleicht' } }).join()).toMatch(/votes\.m1/)
    expect(validate('movies', { ...examples.movies, votes: { 'a.b': 'up' } }).join()).toMatch(/nicht erlaubt/)
  })

  it('weist ein falsches Datumsformat im Kinotermin ab', () => {
    expect(validate('appointments', { ...examples.appointments, date: '12.12.2026' }).join()).toMatch(/date: Muster/)
  })

  it('weist ein fehlendes Pflichtfeld ab', () => {
    const { tmEventId: _omit, ...fav } = examples.eventFavorites
    expect(validate('eventFavorites', fav)).toContain('$.tmEventId: fehlt')
  })

  it('ordnet Favoriten immer einem gültigen Mitglied zu', () => {
    const { memberId: _omit, ...artist } = examples.artistFavorites
    expect(validate('artistFavorites', artist)).toContain('$.memberId: fehlt')
    expect(validate('eventFavorites', { ...examples.eventFavorites, memberId: 'a.b' }).join()).toMatch(/memberId: Muster/)
    expect(validate('movies', { ...examples.movies, favoriteOf: ['a.b'] }).join()).toMatch(/favoriteOf\[0\]: Muster/)
  })

  it('verlangt beim Film den Typ film oder serie', () => {
    const { type: _omit, ...movie } = examples.movies
    expect(validate('movies', movie)).toContain('$.type: fehlt')
    expect(validate('movies', { ...examples.movies, type: 'buch' })).not.toEqual([])
  })

  it('nimmt beim Mitglied nur einen PIN-Hash an, nie den PIN selbst', () => {
    expect(validate('members', { ...examples.members, pinHash: '1234' }).join()).toMatch(/pinHash: Muster/)
    expect(validate('members', { ...examples.members, id: 'a.b' }).join()).toMatch(/id: Muster/)
  })

  it('weist einen unbekannten Aktivitätstyp ab', () => {
    expect(validate('activities', { ...examples.activities, type: 'hacked' })).not.toEqual([])
  })
})
