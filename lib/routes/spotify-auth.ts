import { currentMemberId, profileRequired } from '../auth/currentMember.js'
import { cookieHeader, readCookie } from '../cookies.js'
import { authorizeUrl, exchangeCode, refreshCookie } from '../music/spotifyUser.js'

// Spotify verbinden und trennen (pro Profil, für den Tour-Radar)
//
//   GET /api/spotify-auth?action=login&from=musik    → weiter zur Anmeldung bei Spotify
//   GET /api/spotify-auth?code=…&state=…             Rückkehr von Spotify → Verbindung speichern
//   GET /api/spotify-auth?action=logout&from=musik   → Verbindung trennen
//
// Danach geht es zurück auf die Seite aus from (ohne Angabe: Tour-Radar). Diese Adresse muss im Spotify-Dashboard
// als Redirect URI eingetragen sein (siehe README).

const STATE_COOKIE = 'spotify_state'
const ONE_YEAR = 365 * 24 * 60 * 60
const TEN_MINUTES = 10 * 60
/** Erlaubte Rücksprünge; nur feste Seiten, damit niemand auf eine fremde Adresse umleiten kann */
const RETURN_PATHS: Record<string, string> = { 'tour-radar': '/events/tour-radar', musik: '/musik' }
const DEFAULT_RETURN = 'tour-radar'
const returnKey = (from: string | null | undefined) => (from && Object.hasOwn(RETURN_PATHS, from) ? from : DEFAULT_RETURN)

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
  const back = (from: string, result?: string, cookies: string[] = []) => {
    const path = RETURN_PATHS[from]
    return redirect(result ? `${path}?spotify=${result}` : path, cookies)
  }

  if (params.get('action') === 'login') {
    // der Rücksprung reist im Zufallswert mit und ist dadurch vor Änderungen geschützt
    const state = `${crypto.randomUUID()}.${returnKey(params.get('from'))}`
    return redirect(authorizeUrl(redirectUri(request), state), [
      cookieHeader(request, STATE_COOKIE, state, TEN_MINUTES),
    ])
  }

  if (params.get('action') === 'logout') {
    return back(returnKey(params.get('from')), undefined, [cookieHeader(request, cookie, '', 0)])
  }

  // Rückkehr von Spotify
  const clearState = cookieHeader(request, STATE_COOKIE, '', 0)
  const code = params.get('code')
  const state = params.get('state')
  const from = returnKey(state?.split('.')[1])
  if (!code || !state || state !== readCookie(request, STATE_COOKIE)) return back(from, 'fehler', [clearState])

  try {
    const { refreshToken } = await exchangeCode(code, redirectUri(request))
    return back(from, undefined, [clearState, cookieHeader(request, cookie, refreshToken, ONE_YEAR)])
  } catch (err) {
    console.error(err)
    return back(from, 'fehler', [clearState])
  }
}
