// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MediaSummary } from '../shared/media.js'
import { searchEvents } from './events/ticketmaster.js'
import { searchMovies } from './movies/tmdb.js'
import { searchMusic } from './music/spotify.js'
import { AREAS, interleave, type SearchArea, searchAll } from './search.js'

vi.mock('./movies/tmdb.js', () => ({ searchMovies: vi.fn() }))
vi.mock('./events/ticketmaster.js', () => ({ searchEvents: vi.fn() }))
vi.mock('./music/spotify.js', () => ({ searchMusic: vi.fn() }))

const hit = (id: string): MediaSummary => ({ kind: 'movie', source: 'tmdb', id, title: id, subtitle: '', imageUrl: null })
const area = (source: SearchArea['source'], search: SearchArea['search']): SearchArea => ({
  name: 'movies',
  source,
  search,
})

describe('interleave', () => {
  it('nimmt die Treffer abwechselnd aus jeder Liste', () => {
    expect(interleave([['f1', 'f2', 'f3'], ['e1'], ['m1', 'm2']])).toEqual(['f1', 'e1', 'm1', 'f2', 'm2', 'f3'])
  })

  it('kommt mit leeren Listen zurecht', () => {
    expect(interleave([[], ['a']])).toEqual(['a'])
    expect(interleave([])).toEqual([])
  })
})

describe('searchAll', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('fragt alle Bereiche gleichzeitig ab und mischt die Treffer', async () => {
    const result = await searchAll('x', [
      area('tmdb', async () => [hit('f1'), hit('f2')]),
      area('ticketmaster', async () => [hit('e1')]),
    ])
    expect(result).toEqual({ results: [hit('f1'), hit('e1'), hit('f2')], failed: [] })
  })

  it('liefert die übrigen Treffer, wenn eine Quelle ausfällt, und nennt die ausgefallene', async () => {
    const result = await searchAll('x', [
      area('tmdb', async () => [hit('f1')]),
      area('spotify', async () => {
        throw new Error('Zeitüberschreitung')
      }),
    ])
    expect(result).toEqual({ results: [hit('f1')], failed: ['spotify'] })
    expect(console.error).toHaveBeenCalled()
  })

  it('bindet TMDB, Ticketmaster und Spotify über dieselbe Schnittstelle an', async () => {
    vi.mocked(searchMovies).mockResolvedValue([
      { id: 1, title: 'Film', type: 'film', year: '2024', genre: '', rating: 0, overview: '', posterPath: null },
    ])
    vi.mocked(searchEvents).mockResolvedValue([
      {
        id: 'e1',
        title: 'Konzert',
        date: '',
        time: null,
        city: 'Bern',
        venue: 'Halle',
        address: '',
        genre: '',
        ticketsAvailable: true,
        url: '',
        imageUrl: null,
        description: '',
      },
    ])
    vi.mocked(searchMusic).mockResolvedValue({
      artists: [{ id: 'a1', name: 'Band', imageUrl: null, url: '' }],
      albums: [
        {
          id: 'al1',
          title: 'Album',
          artist: 'Band',
          albumType: 'album',
          releaseDate: '',
          totalTracks: 1,
          imageUrl: null,
          url: '',
        },
      ],
    })

    const { results, failed } = await searchAll('band')

    expect(failed).toEqual([])
    expect(results.map((r) => `${r.kind}:${r.id}`)).toEqual(['movie:1', 'event:e1', 'artist:a1', 'album:al1'])
    expect(searchEvents).toHaveBeenCalledWith({ keyword: 'band' })
    expect(AREAS.map((a) => a.name)).toEqual(['movies', 'events', 'music'])
  })
})
