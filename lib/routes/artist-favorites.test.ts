// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SourceError } from '../http.js'
import { currentMemberId } from '../auth/currentMember.js'
import { addFavorite, listFavorites, removeFavorite } from '../music/favorites.js'
import { getArtist } from '../music/spotify.js'
import type { SpotifyArtist } from '../../shared/media.js'
import { DELETE, GET, POST } from './artist-favorites.js'

vi.mock('../activities/activities.js', () => ({ logActivity: vi.fn() }))
vi.mock('../auth/currentMember.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../auth/currentMember.js')>()),
  currentMemberId: vi.fn(),
}))
vi.mock('../music/favorites.js', () => ({ addFavorite: vi.fn(), listFavorites: vi.fn(), removeFavorite: vi.fn() }))
vi.mock('../music/spotify.js', () => ({ getArtist: vi.fn() }))

const ID = '4gzpq5DPGxSnKTe4SA8HAU'
const URL_BASE = 'https://medvent.test/api/artist-favorites'
const post = (body: string) => POST(new Request(URL_BASE, { method: 'POST', body }))
const del = (query: string) => DELETE(new Request(URL_BASE + query, { method: 'DELETE' }))
const artist: SpotifyArtist = { id: ID, name: 'Coldplay', imageUrl: null, url: '' }

describe('/api/artist-favorites', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(currentMemberId).mockResolvedValue('m-anna')
    vi.mocked(listFavorites).mockResolvedValue([artist])
    vi.mocked(getArtist).mockResolvedValue(artist)
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('liefert die gespeicherten Künstler ohne Spotify und speichert die Antwort nicht im CDN', async () => {
    const res = await GET(new Request(URL_BASE))
    expect(await res.json()).toEqual({ results: [artist] })
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    expect(getArtist).not.toHaveBeenCalled()
  })

  it('speichert einen Künstler mit den Daten von Spotify, nicht mit jenen aus dem Browser', async () => {
    const res = await post(JSON.stringify({ spotifyArtistId: ID, name: 'Gefälscht' }))
    expect(await res.json()).toEqual(artist)
    expect(getArtist).toHaveBeenCalledWith(ID)
    expect(addFavorite).toHaveBeenCalledWith('m-anna', artist)
  })

  it('entfernt einen Künstler', async () => {
    const res = await del(`?spotifyArtistId=${ID}`)
    expect(await res.json()).toEqual({ spotifyArtistId: ID })
    expect(removeFavorite).toHaveBeenCalledWith('m-anna', ID)
  })

  it.each(['kein json', 'null', '{}', '{"spotifyArtistId":"zu-kurz"}', '{"spotifyArtistId":{"$ne":""}}'])(
    'lehnt ungültige Eingaben beim Speichern ab (%s)',
    async (body) => {
      expect((await post(body)).status).toBe(400)
      expect(getArtist).not.toHaveBeenCalled()
    },
  )

  it.each(['', '?spotifyArtistId=', '?spotifyArtistId=../x'])('lehnt ungültige IDs beim Entfernen ab (%s)', async (q) => {
    expect((await del(q)).status).toBe(400)
    expect(removeFavorite).not.toHaveBeenCalled()
  })

  it('speichert nichts, wenn Spotify den Künstler nicht kennt oder gestört ist', async () => {
    vi.mocked(getArtist).mockRejectedValue(new SourceError('spotify', 404, 'HTTP 404'))
    expect((await post(JSON.stringify({ spotifyArtistId: ID }))).status).toBe(404)
    vi.mocked(getArtist).mockRejectedValue(new SourceError('spotify', 500, 'HTTP 500'))
    expect((await post(JSON.stringify({ spotifyArtistId: ID }))).status).toBe(502)
    expect(addFavorite).not.toHaveBeenCalled()
  })

  it('verlangt ein gewähltes Profil', async () => {
    vi.mocked(currentMemberId).mockResolvedValue(null)
    for (const res of [await GET(new Request(URL_BASE)), await del(`?spotifyArtistId=${ID}`)]) {
      expect(res.status).toBe(401)
    }
    expect(listFavorites).not.toHaveBeenCalled()
    expect(removeFavorite).not.toHaveBeenCalled()
  })

  it('meldet eine gestörte Datenbank mit 503 ohne Details', async () => {
    const failure = Object.assign(new Error('mongodb+srv://user:geheim@cluster'), { name: 'MongoServerSelectionError' })
    vi.mocked(listFavorites).mockRejectedValue(failure)
    vi.mocked(addFavorite).mockRejectedValue(failure)
    vi.mocked(removeFavorite).mockRejectedValue(failure)
    const body = JSON.stringify({ spotifyArtistId: ID })
    for (const res of [await GET(new Request(URL_BASE)), await post(body), await del(`?spotifyArtistId=${ID}`)]) {
      expect(res.status).toBe(503)
      expect(await res.json()).toEqual({ error: 'Datenbank nicht erreichbar' })
    }
  })
})
