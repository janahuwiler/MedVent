import type { SpotifyArtist } from '../../shared/media.js'
import { fetchJson } from '../http.js'
import { normalizeArtist, type RawArtist } from './spotify.js'

// Spotify im Namen einer Person: Anmeldung (Authorization Code Flow) und Top-Künstler
//
// Der Server tauscht den Code mit dem Client Secret gegen Tokens. Der Browser sieht die Tokens nie,
// das Refresh-Token liegt in einem HttpOnly-Cookie (siehe lib/routes/spotify-auth.ts).

const AUTHORIZE_URL = 'https://accounts.spotify.com/authorize'
const TOKEN_URL = 'https://accounts.spotify.com/api/token'
const BASE_URL = 'https://api.spotify.com/v1'
/** nur Lesezugriff auf die meistgehörten Künstler */
const SCOPE = 'user-top-read'
/** Cookie mit dem Refresh-Token – eines pro Profil, damit sich Profile auf demselben Gerät nicht vermischen */
export const refreshCookie = (memberId: string) => `spotify_refresh_${memberId}`
/** Höchstens so viele Top-Künstler fliessen in den Tour-Radar */
export const TOP_ARTIST_COUNT = 10

function credentials() {
  const id = process.env.SPOTIFY_CLIENT_ID
  const secret = process.env.SPOTIFY_CLIENT_SECRET
  if (!id || !secret) throw new Error('SPOTIFY_CLIENT_ID oder SPOTIFY_CLIENT_SECRET fehlt (siehe .env.example).')
  return { id, secret }
}

/** Adresse der Spotify-Anmeldung; state schützt davor, fremde Anmeldungen unterzuschieben */
export function authorizeUrl(redirectUri: string, state: string): string {
  const url = new URL(AUTHORIZE_URL)
  url.search = new URLSearchParams({
    client_id: credentials().id,
    response_type: 'code',
    redirect_uri: redirectUri,
    scope: SCOPE,
    state,
  }).toString()
  return url.toString()
}

export type UserTokens = { accessToken: string; refreshToken: string }

async function requestTokens(params: Record<string, string>, previousRefreshToken = ''): Promise<UserTokens> {
  const { id, secret } = credentials()
  const res = await fetchJson<{ access_token: string; refresh_token?: string }>('spotify', new URL(TOKEN_URL), {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(params),
  })
  // Beim Erneuern schickt Spotify nicht immer ein neues Refresh-Token: dann gilt das bisherige weiter
  return { accessToken: res.access_token, refreshToken: res.refresh_token ?? previousRefreshToken }
}

/** Code aus der Rückkehr von Spotify gegen Tokens tauschen */
export function exchangeCode(code: string, redirectUri: string): Promise<UserTokens> {
  return requestTokens({ grant_type: 'authorization_code', code, redirect_uri: redirectUri })
}

/** Neues Zugriffstoken mit dem Refresh-Token holen */
export function refreshTokens(refreshToken: string): Promise<UserTokens> {
  return requestTokens({ grant_type: 'refresh_token', refresh_token: refreshToken }, refreshToken)
}

/**
 * Meistgehörte Künstler: zuerst die letzten vier Wochen, ergänzt um die letzten sechs Monate.
 * So zählen auch Künstler, die man zurzeit oft hört, ohne sie bewusst als Favorit zu speichern.
 */
export async function topArtists(accessToken: string): Promise<SpotifyArtist[]> {
  const load = async (timeRange: 'short_term' | 'medium_term') => {
    const url = new URL(`${BASE_URL}/me/top/artists`)
    url.search = new URLSearchParams({ time_range: timeRange, limit: String(TOP_ARTIST_COUNT) }).toString()
    const res = await fetchJson<{ items?: RawArtist[] }>('spotify', url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    return (res.items ?? []).map(normalizeArtist)
  }
  const [recent, longer] = await Promise.all([load('short_term'), load('medium_term')])
  const unique = [...recent, ...longer].filter((a, i, all) => all.findIndex((b) => b.id === a.id) === i)
  return unique.slice(0, TOP_ARTIST_COUNT)
}
