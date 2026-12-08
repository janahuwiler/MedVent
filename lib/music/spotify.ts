import type { SpotifyAlbum, SpotifyArtist } from '../../shared/media.js'
import { fetchJson, SourceError } from '../http.js'

// Spotify – Musik
//  1. Mapping: Rohformat → SpotifyArtist, SpotifyAlbum (reine Funktionen)
//  2. Abruf: Client Credentials Flow und Web API

// ---------------------------------------------------------------------------
// 1. Mapping
// ---------------------------------------------------------------------------

export type RawImage = { url: string }
export type RawLink = { spotify?: string }
export type RawArtist = { id: string; name: string; images?: RawImage[]; external_urls?: RawLink }
export type RawAlbum = {
  id: string
  name: string
  album_type?: string
  artists?: { name: string }[]
  release_date?: string
  total_tracks?: number
  images?: RawImage[]
  external_urls?: RawLink
}

const joinArtists = (artists: { name: string }[] = []) => artists.map((a) => a.name).join(', ')

export function normalizeArtist(raw: RawArtist): SpotifyArtist {
  return {
    id: raw.id,
    name: raw.name,
    imageUrl: raw.images?.[0]?.url ?? null,
    url: raw.external_urls?.spotify ?? '',
  }
}

const ALBUM_TYPES = ['album', 'single', 'compilation'] as const

export function normalizeAlbum(raw: RawAlbum): SpotifyAlbum {
  const albumType = ALBUM_TYPES.find((t) => t === raw.album_type) ?? 'album'
  return {
    id: raw.id,
    title: raw.name,
    artist: joinArtists(raw.artists),
    albumType,
    releaseDate: raw.release_date ?? '',
    totalTracks: raw.total_tracks ?? 0,
    imageUrl: raw.images?.[0]?.url ?? null,
    url: raw.external_urls?.spotify ?? '',
  }
}


// ---------------------------------------------------------------------------
// 2. Abruf
// ---------------------------------------------------------------------------

const TOKEN_URL = 'https://accounts.spotify.com/api/token'
const BASE_URL = 'https://api.spotify.com/v1'
const MARKET = 'CH' // nur Inhalte, die in der Schweiz verfügbar sind
const LIMIT = '10' // Höchstwert der Spotify-Suche pro Typ

/**
 * Client Credentials Flow: Mit Client-ID und Secret erhält der Server ein Zugriffstoken für
 * öffentliche Daten (Suche, Alben). Ein Login der Nutzer ist dafür nicht nötig. Das Token ist
 * 1 h gültig und wird pro Function-Instanz wiederverwendet.
 */
let token: { value: string; expiresAt: number } | null = null

async function getToken(): Promise<string> {
  if (token && Date.now() < token.expiresAt) return token.value

  const id = process.env.SPOTIFY_CLIENT_ID
  const secret = process.env.SPOTIFY_CLIENT_SECRET
  if (!id || !secret) throw new Error('SPOTIFY_CLIENT_ID oder SPOTIFY_CLIENT_SECRET fehlt (siehe .env.example).')

  const res = await fetchJson<{ access_token: string; expires_in: number }>('spotify', new URL(TOKEN_URL), {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'client_credentials' }),
  })
  // 1 Minute Reserve, damit das Token nicht während einer Anfrage abläuft
  token = { value: res.access_token, expiresAt: Date.now() + (res.expires_in - 60) * 1000 }
  return token.value
}

/** Nur für Tests: zwischengespeichertes Token verwerfen */
export function clearToken(): void {
  token = null
}

async function spotify<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(BASE_URL + path)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  try {
    return await fetchJson<T>('spotify', url, { headers: { Authorization: `Bearer ${await getToken()}` } })
  } catch (err) {
    if (err instanceof SourceError && err.status === 401) token = null // ungültiges Token: beim nächsten Mal neu holen
    throw err
  }
}

type Paging<T> = { items?: T[] }

/** Suche nach Künstlern und Alben */
export async function searchMusic(query: string): Promise<{ artists: SpotifyArtist[]; albums: SpotifyAlbum[] }> {
  const res = await spotify<{ artists?: Paging<RawArtist>; albums?: Paging<RawAlbum> }>('/search', {
    q: query,
    type: 'artist,album',
    market: MARKET,
    limit: LIMIT,
  })
  return {
    artists: (res.artists?.items ?? []).map(normalizeArtist),
    albums: (res.albums?.items ?? []).map(normalizeAlbum),
  }
}

/**
 * Neue Releases der letzten zwei Wochen
 * Der eigentliche Endpunkt /browse/new-releases ist für neue Spotify-Apps gesperrt (403);
 * der Suchfilter tag:new liefert dieselbe Art von Ergebnis.
 */
export async function newReleases(): Promise<SpotifyAlbum[]> {
  const res = await spotify<{ albums?: Paging<RawAlbum> }>('/search', {
    q: 'tag:new',
    type: 'album',
    market: MARKET,
    limit: LIMIT,
  })
  return (res.albums?.items ?? []).map(normalizeAlbum)
}

/** Einzelner Künstler, z. B. zum Speichern als Favorit */
export async function getArtist(id: string): Promise<SpotifyArtist> {
  return normalizeArtist(await spotify<RawArtist>(`/artists/${encodeURIComponent(id)}`))
}
