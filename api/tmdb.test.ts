// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getMovie, nowPlaying, searchMovies, trending } from '../lib/movies/tmdb.js'
import { SourceError } from '../lib/http.js'
import { GET } from './tmdb.js'

vi.mock('../lib/movies/tmdb.js', () => ({
  searchMovies: vi.fn(),
  trending: vi.fn(),
  nowPlaying: vi.fn(),
  getMovie: vi.fn(),
}))

const movie = { id: 1, title: 'Film', type: 'film', year: '2024', genre: 'Drama', rating: 7, overview: '', posterPath: null } as const
const call = (query: string) => GET(new Request(`https://medvent.test/api/tmdb${query}`))

describe('GET /api/tmdb', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('sucht und speichert die Antwort 24 h im CDN', async () => {
    vi.mocked(searchMovies).mockResolvedValue([movie])
    const res = await call('?q=%20film%20')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ results: [movie] })
    expect(searchMovies).toHaveBeenCalledWith('film')
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=86400')
  })

  it('liefert die Listen fürs Dashboard', async () => {
    vi.mocked(trending).mockResolvedValue([movie])
    vi.mocked(nowPlaying).mockResolvedValue([])
    expect((await call('?list=trending')).status).toBe(200)
    expect((await call('?list=now-playing')).status).toBe(200)
    expect(trending).toHaveBeenCalled()
    expect(nowPlaying).toHaveBeenCalled()
  })

  it('liefert die Detailansicht oder 404', async () => {
    vi.mocked(getMovie).mockResolvedValueOnce(movie).mockResolvedValueOnce(null)
    expect(await (await call('?type=film&id=1')).json()).toEqual(movie)
    expect(getMovie).toHaveBeenCalledWith('film', 1)
    expect((await call('?type=film&id=2')).status).toBe(404)
  })

  it.each([
    ['', /erwartet/],
    ['?q=', /Suchbegriff fehlt/],
    [`?q=${'x'.repeat(101)}`, /länger/],
    ['?list=top', /list muss/],
    ['?type=buch&id=1', /type muss/],
    ['?type=film&id=abc', /id muss/],
    ['?type=film&id=-3', /id muss/],
  ])('lehnt ungültige Parameter ab (%s)', async (query, message) => {
    const res = await call(query)
    expect(res.status).toBe(400)
    const body = (await res.json()) as { error: string }
    expect(body.error).toMatch(message)
  })

  it('meldet eine gestörte Quelle mit 502', async () => {
    vi.mocked(searchMovies).mockRejectedValue(new SourceError('tmdb', 503, 'tmdb: HTTP 503'))
    const res = await call('?q=film')
    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ error: 'Datenquelle nicht erreichbar', source: 'tmdb' })
  })
})
