// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { currentMemberId } from '../auth/currentMember.js'
import { exchangeCode } from '../music/spotifyUser.js'
import { GET } from './spotify-auth.js'

vi.mock('../auth/currentMember.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../auth/currentMember.js')>()),
  currentMemberId: vi.fn(),
}))
vi.mock('../music/spotifyUser.js', () => ({
  refreshCookie: (memberId: string) => `spotify_refresh_${memberId}`,
  authorizeUrl: (redirectUri: string, state: string) => `https://accounts.spotify.com/authorize?r=${redirectUri}&s=${state}`,
  exchangeCode: vi.fn(),
}))

const call = (query: string, cookie?: string) =>
  GET(new Request(`https://medvent.test/api/spotify-auth${query}`, { headers: cookie ? { cookie } : {} }))
const cookies = (res: Response) => res.headers.getSetCookie()

describe('GET /api/spotify-auth', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(currentMemberId).mockResolvedValue('m-anna')
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('leitet zur Anmeldung bei Spotify weiter und merkt sich den Zufallswert', async () => {
    const res = await call('?action=login')
    expect(res.status).toBe(302)
    const location = res.headers.get('Location') ?? ''
    expect(location).toContain('https://accounts.spotify.com/authorize?r=https://medvent.test/api/spotify-auth')
    const state = location.split('&s=')[1]
    expect(cookies(res)).toEqual([expect.stringMatching(new RegExp(`^spotify_state=${state}; .*HttpOnly`))])
  })

  it('speichert nach der Rückkehr das Refresh-Token in einem geschützten Cookie', async () => {
    vi.mocked(exchangeCode).mockResolvedValue({ accessToken: 'a', refreshToken: 'r1' })
    const res = await call('?code=c1&state=s1', 'spotify_state=s1')
    expect(exchangeCode).toHaveBeenCalledWith('c1', 'https://medvent.test/api/spotify-auth')
    expect(res.headers.get('Location')).toBe('/events/tour-radar')
    expect(cookies(res)).toContain('spotify_refresh_m-anna=r1; Path=/api; HttpOnly; SameSite=Lax; Max-Age=31536000; Secure')
    expect(cookies(res)).toContainEqual(expect.stringMatching(/^spotify_state=; .*Max-Age=0/))
  })

  it.each([
    ['ohne Code', '?state=s1', 'spotify_state=s1'],
    ['abgelehnt', '?error=access_denied&state=s1', 'spotify_state=s1'],
    ['falscher Zufallswert', '?code=c1&state=fremd', 'spotify_state=s1'],
    ['ohne Cookie', '?code=c1&state=s1', undefined],
  ])('meldet einen Fehler und speichert nichts (%s)', async (_name, query, cookie) => {
    const res = await call(query, cookie)
    expect(res.headers.get('Location')).toBe('/events/tour-radar?spotify=fehler')
    expect(exchangeCode).not.toHaveBeenCalled()
    expect(cookies(res).some((c) => c.startsWith('spotify_refresh_m-anna='))).toBe(false)
  })

  it('meldet einen Fehler, wenn Spotify den Code ablehnt', async () => {
    vi.mocked(exchangeCode).mockRejectedValue(new Error('invalid_grant'))
    const res = await call('?code=c1&state=s1', 'spotify_state=s1')
    expect(res.headers.get('Location')).toBe('/events/tour-radar?spotify=fehler')
  })

  it('verlangt ein gewähltes Profil', async () => {
    vi.mocked(currentMemberId).mockResolvedValue(null)
    expect((await call('?action=login')).status).toBe(401)
  })

  it('trennt die Verbindung', async () => {
    const res = await call('?action=logout', 'spotify_refresh_m-anna=r1')
    expect(res.headers.get('Location')).toBe('/events/tour-radar')
    expect(cookies(res)).toEqual([expect.stringMatching(/^spotify_refresh_m-anna=; .*Max-Age=0/)])
  })
})
