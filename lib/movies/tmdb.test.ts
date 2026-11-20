// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildGenreMap,
  clearGenreCache,
  getMovie,
  normalizeDetail,
  normalizeItem,
  nowPlaying,
  searchMovies,
  type TmdbRawItem,
} from './tmdb.js'

// ---------------------------------------------------------------------------
// 1. Mapping
// ---------------------------------------------------------------------------

const genreMap = { 16: 'Animation', 28: 'Action' }

describe('buildGenreMap', () => {
  it('führt Film- und Serien-Genres zusammen', () => {
    expect(buildGenreMap([{ id: 16, name: 'Animation' }], [{ id: 10765, name: 'Sci-Fi & Fantasy' }])).toEqual({
      16: 'Animation',
      10765: 'Sci-Fi & Fantasy',
    })
  })
})

describe('normalizeItem', () => {
  it('mappt einen Film korrekt', () => {
    const raw: TmdbRawItem = {
      id: 10,
      media_type: 'movie',
      title: 'Inside Out 2',
      release_date: '2024-06-11',
      genre_ids: [16],
      vote_average: 7.87,
      overview: 'Riley wird älter.',
      poster_path: '/poster.jpg',
    }

    expect(normalizeItem(raw, genreMap)).toEqual({
      id: 10,
      title: 'Inside Out 2',
      type: 'film',
      year: '2024',
      genre: 'Animation',
      rating: 7.9,
      overview: 'Riley wird älter.',
      posterPath: '/poster.jpg',
    })
  })

  it('mappt eine Serie (name/first_air_date statt title/release_date)', () => {
    const raw: TmdbRawItem = { id: 20, media_type: 'tv', name: 'Silo', first_air_date: '2023-05-04', genre_ids: [28] }

    expect(normalizeItem(raw, genreMap)).toMatchObject({ type: 'serie', title: 'Silo', year: '2023', genre: 'Action' })
  })

  it('verwirft Personen-Treffer', () => {
    expect(normalizeItem({ id: 30, media_type: 'person', name: 'Jemand' }, genreMap)).toBeNull()
  })

  it('verwirft Einträge ohne Titel', () => {
    expect(normalizeItem({ id: 40, media_type: 'movie' }, genreMap)).toBeNull()
  })

  it('fällt auf Standardwerte zurück, wenn Felder fehlen', () => {
    expect(normalizeItem({ id: 50, media_type: 'movie', title: 'Ohne Details' }, genreMap)).toEqual({
      id: 50,
      title: 'Ohne Details',
      type: 'film',
      year: '–',
      genre: 'Unbekannt',
      rating: 0,
      overview: '',
      posterPath: null,
    })
  })

  it('rundet die Bewertung auf eine Nachkommastelle', () => {
    expect(normalizeItem({ id: 60, media_type: 'movie', title: 'X', vote_average: 6.666 }, genreMap)?.rating).toBe(6.7)
  })
})

describe('normalizeDetail', () => {
  it('mappt eine Film-Detailseite mit Genre-Objekten', () => {
    const raw = { id: 10, title: 'Inside Out 2', release_date: '2024-06-11', genres: [{ id: 16, name: 'Animation' }] }
    expect(normalizeDetail(raw, 'film')).toMatchObject({ type: 'film', title: 'Inside Out 2', genre: 'Animation' })
  })

  it('mappt eine Serien-Detailseite und fällt ohne Genres auf Unbekannt zurück', () => {
    expect(normalizeDetail({ id: 20, name: 'Silo', first_air_date: '2023-05-04' }, 'serie')).toMatchObject({
      type: 'serie',
      title: 'Silo',
      year: '2023',
      genre: 'Unbekannt',
    })
  })

  it('liefert null ohne Titel', () => {
    expect(normalizeDetail({ id: 30 }, 'film')).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// 2. Abruf (TMDB-API simuliert, kein Netzwerk)
// ---------------------------------------------------------------------------

// Antwort je nach Pfad, alle Aufrufe werden in `calls` festgehalten
let calls: URL[] = []

function fakeTmdb(routes: Record<string, unknown>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: URL) => {
      calls.push(input)
      const body = routes[input.pathname.replace('/3', '')]
      return body ? Response.json(body) : new Response('not found', { status: 404 })
    }),
  )
}

const genres = {
  '/genre/movie/list': { genres: [{ id: 16, name: 'Animation' }] },
  '/genre/tv/list': { genres: [{ id: 18, name: 'Drama' }] },
}

describe('TMDB-Abruf', () => {
  beforeEach(() => {
    calls = []
    clearGenreCache()
    vi.stubEnv('TMDB_API_KEY', 'abc123')
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('sucht auf Deutsch mit API-Key, verwirft Personen und übersetzt Genres', async () => {
    fakeTmdb({
      ...genres,
      '/search/multi': {
        results: [
          { id: 1, media_type: 'movie', title: 'Alles steht Kopf 2', genre_ids: [16] },
          { id: 2, media_type: 'person', name: 'Jemand' },
          { id: 3, media_type: 'tv', name: 'Silo', genre_ids: [18] },
        ],
      },
    })

    const result = await searchMovies('kopf')

    expect(result.map((m) => [m.title, m.type, m.genre])).toEqual([
      ['Alles steht Kopf 2', 'film', 'Animation'],
      ['Silo', 'serie', 'Drama'],
    ])
    const search = calls.find((url) => url.pathname.endsWith('/search/multi'))!
    expect(search.searchParams.get('query')).toBe('kopf')
    expect(search.searchParams.get('language')).toBe('de-DE')
    expect(search.searchParams.get('api_key')).toBe('abc123')
  })

  it('lädt die Genres nur einmal', async () => {
    fakeTmdb({ ...genres, '/search/multi': { results: [] } })
    await searchMovies('a')
    await searchMovies('b')
    expect(calls.filter((url) => url.pathname.includes('/genre/')).length).toBe(2) // Film + Serie, nicht 4
  })

  it('markiert «Jetzt im Kino» als Filme und fragt für die Schweiz an', async () => {
    fakeTmdb({ ...genres, '/movie/now_playing': { results: [{ id: 5, title: 'Kinofilm' }] } })
    expect(await nowPlaying()).toMatchObject([{ id: 5, type: 'film' }])
    expect(calls.find((url) => url.pathname.endsWith('/now_playing'))!.searchParams.get('region')).toBe('CH')
  })

  it('lädt Details über /movie bzw. /tv', async () => {
    fakeTmdb({ '/tv/7': { id: 7, name: 'Silo', genres: [{ id: 18, name: 'Drama' }] } })
    expect(await getMovie('serie', 7)).toMatchObject({ id: 7, type: 'serie', genre: 'Drama' })
    await expect(getMovie('film', 7)).rejects.toMatchObject({ source: 'tmdb', status: 404 })
  })

  it('meldet einen fehlenden Schlüssel verständlich', async () => {
    vi.stubEnv('TMDB_API_KEY', '')
    await expect(searchMovies('x')).rejects.toThrow('TMDB_API_KEY fehlt')
  })
})
