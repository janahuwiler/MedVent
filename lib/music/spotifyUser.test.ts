// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { authorizeUrl, exchangeCode, refreshTokens, topArtists } from './spotifyUser.js'

type Call = { url: URL; init?: RequestInit }
let calls: Call[] = []

function fakeSpotify(handler: (url: URL) => unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: URL, init?: RequestInit) => {
      calls.push({ url, init })
      return Response.json(handler(url))
    }),
  )
}

const artist = (id: string) => ({ id, name: `Künstler ${id}` })

describe('Spotify im Namen einer Person', () => {
  beforeEach(() => {
    calls = []
    vi.stubEnv('SPOTIFY_CLIENT_ID', 'client-id')
    vi.stubEnv('SPOTIFY_CLIENT_SECRET', 'client-secret')
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('baut die Anmeldeadresse mit nur lesendem Zugriff auf die Top-Künstler', () => {
    const url = new URL(authorizeUrl('https://medvent.test/api/spotify-auth', 'state-1'))
    expect(url.origin + url.pathname).toBe('https://accounts.spotify.com/authorize')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'client-id',
      response_type: 'code',
      redirect_uri: 'https://medvent.test/api/spotify-auth',
      scope: 'user-top-read',
      state: 'state-1',
    })
  })

  it('tauscht den Code mit dem Client Secret gegen Tokens', async () => {
    fakeSpotify(() => ({ access_token: 'access', refresh_token: 'refresh' }))
    expect(await exchangeCode('code-1', 'https://medvent.test/api/spotify-auth')).toEqual({
      accessToken: 'access',
      refreshToken: 'refresh',
    })
    const init = calls[0].init as RequestInit
    expect((init.headers as Record<string, string>).Authorization).toBe(
      `Basic ${Buffer.from('client-id:client-secret').toString('base64')}`,
    )
    expect(Object.fromEntries(init.body as URLSearchParams)).toEqual({
      grant_type: 'authorization_code',
      code: 'code-1',
      redirect_uri: 'https://medvent.test/api/spotify-auth',
    })
  })

  it('behält beim Erneuern das bisherige Refresh-Token, wenn Spotify kein neues schickt', async () => {
    fakeSpotify(() => ({ access_token: 'neu' }))
    expect(await refreshTokens('alt')).toEqual({ accessToken: 'neu', refreshToken: 'alt' })
    fakeSpotify(() => ({ access_token: 'neu', refresh_token: 'rotiert' }))
    expect(await refreshTokens('alt')).toEqual({ accessToken: 'neu', refreshToken: 'rotiert' })
  })

  it('kombiniert die Top-Künstler der letzten Wochen und Monate ohne Doppelte, höchstens zehn', async () => {
    fakeSpotify((url) =>
      url.searchParams.get('time_range') === 'short_term'
        ? { items: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(artist) }
        : { items: ['b', 'i', 'j', 'k', 'l'].map(artist) },
    )
    const artists = await topArtists('access')
    expect(artists.map((a) => a.id)).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'])
    expect(calls.map((c) => c.url.pathname)).toEqual(['/v1/me/top/artists', '/v1/me/top/artists'])
    expect(((calls[0].init as RequestInit).headers as Record<string, string>).Authorization).toBe('Bearer access')
  })

  it('meldet fehlende Zugangsdaten verständlich', () => {
    vi.stubEnv('SPOTIFY_CLIENT_ID', '')
    expect(() => authorizeUrl('https://x', 's')).toThrow('SPOTIFY_CLIENT_ID')
  })
})
