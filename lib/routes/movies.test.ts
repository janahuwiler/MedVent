// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SourceError } from '../http.js'
import { getMovie } from '../movies/tmdb.js'
import { currentMemberId } from '../auth/currentMember.js'
import { addToList, listTracked, removeFromList } from '../movies/tracked.js'
import type { Movie } from '../../shared/media.js'
import { GET, PUT } from './movies.js'

vi.mock('../activities/activities.js', () => ({ logActivity: vi.fn() }))
vi.mock('../auth/currentMember.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../auth/currentMember.js')>()),
  currentMemberId: vi.fn(),
}))
vi.mock('../movies/tmdb.js', () => ({ getMovie: vi.fn() }))
vi.mock('../movies/tracked.js', () => ({ addToList: vi.fn(), listTracked: vi.fn(), removeFromList: vi.fn() }))

const put = (body: unknown) =>
  PUT(new Request('https://medvent.test/api/movies', { method: 'PUT', body: JSON.stringify(body) }))
const movie = { id: 10, type: 'film', title: 'Dune' } as Movie
const input = { tmdbId: 10, type: 'film', list: 'favorite', active: true }

describe('/api/movies', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(currentMemberId).mockResolvedValue('m-anna')
    vi.mocked(getMovie).mockResolvedValue(movie)
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('liefert die gespeicherten Filme ohne TMDB und speichert die Antwort nicht im CDN', async () => {
    const tracked = { movie, isFavorite: true, isWatchlist: false, votes: {} }
    vi.mocked(listTracked).mockResolvedValue([tracked])
    const res = await GET(new Request('https://medvent.test/api/movies'))
    expect(await res.json()).toEqual({ results: [tracked] })
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    expect(getMovie).not.toHaveBeenCalled()
  })

  it.each(['favorite', 'watchlist'])('setzt einen Film mit den Daten von TMDB auf die Liste %s', async (list) => {
    const res = await put({ ...input, list, title: 'Gefälscht' })
    expect(await res.json()).toEqual({ movie })
    expect(getMovie).toHaveBeenCalledWith('film', 10)
    expect(addToList).toHaveBeenCalledWith(movie, list, 'm-anna')
  })

  it('nimmt einen Film von der Liste, auch ohne TMDB', async () => {
    const res = await put({ ...input, type: 'serie', list: 'watchlist', active: false })
    expect(await res.json()).toEqual({ movie: null })
    expect(removeFromList).toHaveBeenCalledWith(10, 'serie', 'watchlist', 'm-anna')
    expect(getMovie).not.toHaveBeenCalled()
  })

  it.each([
    [null, /Film fehlt/],
    [{ ...input, tmdbId: '10' }, /Film-ID/],
    [{ ...input, type: 'buch' }, /Typ/],
    [{ ...input, list: 'votes' }, /Liste/],
    [{ ...input, active: 'ja' }, /active/],
  ])('lehnt ungültige Eingaben ab (%j)', async (body, message) => {
    const res = await put(body)
    expect(res.status).toBe(400)
    expect(((await res.json()) as { error: string }).error).toMatch(message)
    expect(addToList).not.toHaveBeenCalled()
    expect(removeFromList).not.toHaveBeenCalled()
  })

  it('speichert nichts, wenn TMDB den Film nicht kennt oder gestört ist', async () => {
    vi.mocked(getMovie).mockResolvedValue(null)
    expect((await put(input)).status).toBe(404)
    vi.mocked(getMovie).mockRejectedValue(new SourceError('tmdb', 404, 'HTTP 404'))
    expect((await put(input)).status).toBe(404)
    vi.mocked(getMovie).mockRejectedValue(new SourceError('tmdb', 500, 'HTTP 500'))
    expect((await put(input)).status).toBe(502)
    expect(addToList).not.toHaveBeenCalled()
  })

  it('verlangt ein gewähltes Profil', async () => {
    vi.mocked(currentMemberId).mockResolvedValue(null)
    for (const res of [await GET(new Request('https://medvent.test/api/movies')), await put(input)]) {
      expect(res.status).toBe(401)
    }
    expect(listTracked).not.toHaveBeenCalled()
    expect(addToList).not.toHaveBeenCalled()
  })

  it('meldet eine gestörte Datenbank mit 503 ohne Details', async () => {
    const failure = Object.assign(new Error('mongodb+srv://user:geheim@cluster'), { name: 'MongoServerSelectionError' })
    vi.mocked(listTracked).mockRejectedValue(failure)
    vi.mocked(addToList).mockRejectedValue(failure)
    for (const res of [await GET(new Request('https://medvent.test/api/movies')), await put(input)]) {
      expect(res.status).toBe(503)
      expect(await res.json()).toEqual({ error: 'Datenbank nicht erreichbar' })
    }
  })
})
