import { currentMemberId, profileRequired } from '../auth/currentMember.js'
import { cookieHeader, readCookie } from '../cookies.js'
import { authorizeUrl, exchangeCode, refreshCookie } from '../music/spotifyUser.js'

// Spotify verbinden und trennen (pro Profil, für den Tour-Radar)
//
//   GET /api/spotify-auth?action=login    → weiter zur Anmeldung bei Spotify
//   GET /api/spotify-auth?code=…&state=…  Rückkehr von Spotify → Verbindung speichern
//   GET /api/spotify-auth?action=logout   → Verbindung trennen
//
// Danach geht es jeweils zurück zum Tour-Radar. Diese Adresse muss im Spotify-Dashboard
// als Redirect URI eingetragen sein (siehe README).

const STATE_COOKIE = 'spotify_state'
const ONE_YEAR = 365 * 24 * 60 * 60
const TEN_MINUTES = 10 * 60
const RADAR_PATH = '/events/tour-radar'

/** Rücksprung-Adresse: gleiche Herkunft wie die Anfrage, ohne Parameter */
const redirectUri = (request: Request) => `${new URL(request.url).origin}/api/spotify-auth`

function redirect(location: string, cookies: string[] = []): Response {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store' })
  for (const cookie of cookies) headers.append('Set-Cookie', cookie)
  return new Response(null, { status: 302, headers })
}

export async function GET(request: Request): Promise<Response> {
  const memberId = await currentMemberId(request)
  if (!memberId) return profileRequired()
  const cookie = refreshCookie(memberId)
  const params = new URL(request.url).searchParams
  const back = (result?: string, cookies: string[] = []) =>
    redirect(result ? `${RADAR_PATH}?spotify=${result}` : RADAR_PATH, cookies)

  if (params.get('action') === 'login') {
    const state = crypto.randomUUID()
    return redirect(authorizeUrl(redirectUri(request), state), [
      cookieHeader(request, STATE_COOKIE, state, TEN_MINUTES),
    ])
  }

  if (params.get('action') === 'logout') return back(undefined, [cookieHeader(request, cookie, '', 0)])

  // Rückkehr von Spotify
  const clearState = cookieHeader(request, STATE_COOKIE, '', 0)
  const code = params.get('code')
  const state = params.get('state')
  if (!code || !state || state !== readCookie(request, STATE_COOKIE)) return back('fehler', [clearState])

  try {
    const { refreshToken } = await exchangeCode(code, redirectUri(request))
    return back(undefined, [clearState, cookieHeader(request, cookie, refreshToken, ONE_YEAR)])
  } catch (err) {
    console.error(err)
    return back('fehler', [clearState])
  }
}
