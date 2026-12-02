import { currentMemberId, profileRequired } from '../auth/currentMember.js'
import { cookieHeader, readCookie } from '../cookies.js'
import { SourceError } from '../http.js'
import { refreshCookie, refreshTokens, topArtists } from '../music/spotifyUser.js'

// Meistgehörte Künstler des gewählten Profils (eigene Spotify-Verbindung)
//
//   GET /api/spotify-me → { connected: false }
//                       | { connected: true, artists: SpotifyArtist[] }   Rang = Reihenfolge
//                       | { connected: false, error: "…" }                Verbindung ungültig oder nicht freigeschaltet
//
// Persönliche Daten: nie im CDN zwischengespeichert.

const ONE_YEAR = 365 * 24 * 60 * 60

function json(body: unknown, cookie?: string): Response {
  const headers = new Headers({ 'Cache-Control': 'private, no-store' })
  if (cookie) headers.append('Set-Cookie', cookie)
  return Response.json(body, { headers })
}

export async function GET(request: Request): Promise<Response> {
  const memberId = await currentMemberId(request)
  if (!memberId) return profileRequired()
  const cookie = refreshCookie(memberId)
  const refreshToken = readCookie(request, cookie)
  if (!refreshToken) return json({ connected: false })

  try {
    const tokens = await refreshTokens(refreshToken)
    const artists = await topArtists(tokens.accessToken)
    // Spotify kann ein neues Refresh-Token ausgeben: dann das Cookie erneuern
    const renewed =
      tokens.refreshToken !== refreshToken
        ? cookieHeader(request, cookie, tokens.refreshToken, ONE_YEAR)
        : undefined
    return json({ connected: true, artists }, renewed)
  } catch (err) {
    console.error(err)
    const forget = cookieHeader(request, cookie, '', 0)
    if (err instanceof SourceError && err.status === 403) {
      return json({ connected: false, error: 'Dieses Spotify-Konto ist für MedVent nicht freigeschaltet.' }, forget)
    }
    if (err instanceof SourceError && (err.status === 400 || err.status === 401)) {
      return json({ connected: false, error: 'Die Spotify-Verbindung ist abgelaufen. Bitte neu verbinden.' }, forget)
    }
    return Response.json({ error: 'Spotify nicht erreichbar', source: 'spotify' }, { status: 502 })
  }
}
