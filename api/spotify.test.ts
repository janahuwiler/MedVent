// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SourceError } from '../lib/http.js'
import { getAlbum, newReleases, searchMusic } from '../lib/music/spotify.js'
import { GET } from './spotify.js'

vi.mock('../lib/music/spotify.js', () => ({
  searchMusic: vi.fn(),
  newReleases: vi.fn(),
  getAlbum: vi.fn(),
  getArtist: vi.fn(),
}))

const ALBUM_ID = '4uLU6hMCjMI75M1A2tKUQC' // 22 Zeichen wie eine echte Spotify-ID
const album = {
  id: ALBUM_ID,
  title: 'Album',
  artist: 'Band',
  albumType: 'album',
  releaseDate: '2024',
  totalTracks: 1,
  imageUrl: null,
  url: '',
} as const
const call = (query: string) => GET(new Request(`https://medvent.test/api/spotify${query}`))

describe('GET /api/spotify', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('sucht Künstler und Alben und speichert die Antwort 24 h im CDN', async () => {
    vi.mocked(searchMusic).mockResolvedValue({ artists: [], albums: [album] })
    const res = await call('?q=%20band%20')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ artists: [], albums: [album] })
    expect(searchMusic).toHaveBeenCalledWith('band')
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=86400')
  })

  it('liefert neue Releases', async () => {
    vi.mocked(newReleases).mockResolvedValue([album])
    expect(await (await call('?list=new-releases')).json()).toEqual({ results: [album] })
  })

  it('liefert die Album-Detailansicht', async () => {
    vi.mocked(getAlbum).mockResolvedValue({ ...album, tracks: [] })
    expect((await call(`?type=album&id=${ALBUM_ID}`)).status).toBe(200)
    expect(getAlbum).toHaveBeenCalledWith(ALBUM_ID)
  })

  it.each([
    ['', /erwartet/],
    ['?q=', /Suchbegriff fehlt/],
    [`?q=${'x'.repeat(101)}`, /länger/],
    ['?list=top', /list muss/],
    [`?type=artist&id=${ALBUM_ID}`, /type muss album/],
    ['?type=album&id=abc', /Spotify-ID/],
    ['?type=album&id=..%2Fartists%2F1234567890123', /Spotify-ID/],
  ])('lehnt ungültige Parameter ab (%s)', async (query, message) => {
    const res = await call(query)
    expect(res.status).toBe(400)
    const body = (await res.json()) as { error: string }
    expect(body.error).toMatch(message)
  })

  it('meldet unbekannte Alben mit 404 und eine gestörte Quelle mit 502', async () => {
    vi.mocked(getAlbum).mockRejectedValue(new SourceError('spotify', 404, 'spotify: HTTP 404'))
    expect((await call(`?type=album&id=${ALBUM_ID}`)).status).toBe(404)

    vi.mocked(searchMusic).mockRejectedValue(new SourceError('spotify', 429, 'spotify: HTTP 429'))
    const res = await call('?q=band')
    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ error: 'Datenquelle nicht erreichbar', source: 'spotify' })
  })
})
