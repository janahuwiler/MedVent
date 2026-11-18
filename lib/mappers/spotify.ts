import type { SpotifyArtist, SpotifyTrack } from '../../shared/media.js'

// Mapping Spotify Web API → SpotifyTrack, SpotifyArtist

export type RawImage = { url: string }
export type RawArtist = { id: string; name: string; images?: RawImage[] }
export type RawTrack = {
  id: string
  name: string
  artists: { name: string }[]
  duration_ms: number
  album?: { images?: RawImage[] }
}

export function normalizeTrack(raw: RawTrack): SpotifyTrack {
  return {
    id: raw.id,
    title: raw.name,
    artist: raw.artists.map((a) => a.name).join(', '),
    durationMs: raw.duration_ms,
    imageUrl: raw.album?.images?.[0]?.url ?? null, // Spotify liefert das grösste Bild zuerst
  }
}

export function normalizeArtist(raw: RawArtist): SpotifyArtist {
  return {
    id: raw.id,
    name: raw.name,
    imageUrl: raw.images?.[0]?.url ?? null,
  }
}
