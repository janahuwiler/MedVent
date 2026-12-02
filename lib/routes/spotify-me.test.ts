// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { currentMemberId } from '../auth/currentMember.js'
import { SourceError } from '../http.js'
import { refreshTokens, topArtists } from '../music/spotifyUser.js'
import type { SpotifyArtist } from '../../shared/media.js'
import { GET } from './spotify-me.js'

vi.mock('../auth/currentMember.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../auth/currentMember.js')>()),
  currentMemberId: vi.fn(),
}))
vi.mock('../music/spotifyUser.js', () => ({
  refreshCookie: (memberId: string) => `spotify_refresh_${memberId}`,
  refreshTokens: vi.fn(),
  topArtists: vi.fn(),
}))

const call = (cookie?: string) =>
  GET(new Request('https://medvent.test/api/spotify-me', { headers: cookie ? { cookie } : {} }))
const muse: SpotifyArtist = { id: 'a1', name: 'Muse', imageUrl: null, url: '' }

describe('GET /api/spotify-me', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(currentMemberId).mockResolvedValue('m-anna')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(refreshTokens).mockResolvedValue({ accessToken: 'a', refreshToken: 'r1' })
    vi.mocked(topArtists).mockResolvedValue([muse])
  })

  it('meldet ohne Verbindung «nicht verbunden», ohne Spotify zu fragen', async () => {
    expect(await (await call()).json()).toEqual({ connected: false })
    expect(refreshTokens).not.toHaveBeenCalled()
  })

  it('liefert die Top-Künstler und speichert die persönliche Antwort nirgends zwischen', async () => {
    const res = await call('spotify_refresh_m-anna=r1')
    expect(await res.json()).toEqual({ connected: true, artists: [muse] })
    expect(res.headers.get('Cache-Control')).toBe('private, no-store')
    expect(refreshTokens).toHaveBeenCalledWith('r1')
    expect(topArtists).toHaveBeenCalledWith('a')
    expect(res.headers.getSetCookie()).toEqual([])
  })

  it('nutzt nur die Verbindung des gewählten Profils', async () => {
    expect(await (await call('spotify_refresh_m-ben=r1')).json()).toEqual({ connected: false })
    expect(refreshTokens).not.toHaveBeenCalled()
  })

  it('verlangt ein gewähltes Profil', async () => {
    vi.mocked(currentMemberId).mockResolvedValue(null)
    expect((await call('spotify_refresh_m-anna=r1')).status).toBe(401)
    expect(refreshTokens).not.toHaveBeenCalled()
  })

  it('erneuert das Cookie, wenn Spotify ein neues Refresh-Token schickt', async () => {
    vi.mocked(refreshTokens).mockResolvedValue({ accessToken: 'a', refreshToken: 'r2' })
    const res = await call('spotify_refresh_m-anna=r1')
    expect(res.headers.getSetCookie()).toEqual([expect.stringMatching(/^spotify_refresh_m-anna=r2; /)])
  })

  it.each([
    [400, /abgelaufen/],
    [401, /abgelaufen/],
    [403, /nicht freigeschaltet/],
  ])('trennt eine ungültige Verbindung (Spotify %i)', async (status, message) => {
    vi.mocked(refreshTokens).mockRejectedValue(new SourceError('spotify', status, `HTTP ${status}`))
    const res = await call('spotify_refresh_m-anna=r1')
    const body = (await res.json()) as { connected: boolean; error: string }
    expect(body.connected).toBe(false)
    expect(body.error).toMatch(message)
    expect(res.headers.getSetCookie()).toEqual([expect.stringMatching(/^spotify_refresh_m-anna=; .*Max-Age=0/)])
  })

  it('meldet eine Störung bei Spotify mit 502 und behält die Verbindung', async () => {
    vi.mocked(topArtists).mockRejectedValue(new SourceError('spotify', 500, 'HTTP 500'))
    const res = await call('spotify_refresh_m-anna=r1')
    expect(res.status).toBe(502)
    expect(res.headers.getSetCookie()).toEqual([])
  })
})
