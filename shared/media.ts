// Gemeinsames Medienmodell: wird von Frontend (src/) und Functions (api/, lib/) gemeinsam verwendet
//
// Aufbau:
//  1. Ein Typ pro Quelle (Movie, TmEvent, SpotifyTrack, SpotifyArtist, SpotifyAlbum) –
//     das Ergebnis des Mappings in lib/movies/tmdb.ts, lib/events/ticketmaster.ts, lib/music/spotify.ts
//  2. MediaSummary – die gemeinsame Kurzform aller Medien (Titel, Untertitel, Bild),
//     z. B. für den Aktivitätsverlauf oder eine Suche über alle Bereiche

// ---------------------------------------------------------------------------
// 1. Typ pro Quelle
// ---------------------------------------------------------------------------

/** Film oder Serie aus TMDB */
export type Movie = {
  id: number
  title: string
  type: 'film' | 'serie'
  /** Erscheinungsjahr, "–" wenn unbekannt */
  year: string
  genre: string
  /** 0–10, eine Nachkommastelle */
  rating: number
  overview: string
  /** relativer TMDB-Pfad, volle URL erst bei der Anzeige */
  posterPath: string | null
}

/** Event aus Ticketmaster */
export type TmEvent = {
  id: string
  title: string
  /** YYYY-MM-DD, "" wenn unbekannt */
  date: string
  /** HH:MM:SS, null wenn unbekannt */
  time: string | null
  city: string
  venue: string
  /** Strasse, PLZ und Ort des Veranstaltungsorts, "" wenn unbekannt */
  address: string
  genre: string
  ticketsAvailable: boolean
  url: string
  /** Bild im Format 16:9, null wenn keines vorhanden */
  imageUrl: string | null
  /** Zusatzinformationen des Veranstalters, "" wenn keine */
  description: string
}

/** Song aus Spotify */
export type SpotifyTrack = {
  id: string
  title: string
  /** alle Künstler, mit ", " verbunden */
  artist: string
  durationMs: number
  imageUrl: string | null
}

/** Künstler aus Spotify */
export type SpotifyArtist = {
  id: string
  name: string
  imageUrl: string | null
  /** Link zum Künstler in Spotify, "" wenn unbekannt */
  url: string
}

/** Album, Single oder Compilation aus Spotify */
export type SpotifyAlbum = {
  id: string
  title: string
  /** alle Künstler, mit ", " verbunden */
  artist: string
  albumType: 'album' | 'single' | 'compilation'
  /** je nach Angabe von Spotify YYYY, YYYY-MM oder YYYY-MM-DD, "" wenn unbekannt */
  releaseDate: string
  totalTracks: number
  imageUrl: string | null
  /** Link zum Album in Spotify, "" wenn unbekannt */
  url: string
}

/** Album mit Titelliste – nur in der Detailansicht */
export type SpotifyAlbumDetail = SpotifyAlbum & { tracks: SpotifyTrack[] }

// ---------------------------------------------------------------------------
// 2. Gemeinsame Kurzform
// ---------------------------------------------------------------------------

export const MEDIA_KINDS = ['movie', 'series', 'event', 'track', 'artist', 'album'] as const
export type MediaKind = (typeof MEDIA_KINDS)[number]

export const MEDIA_SOURCES = ['tmdb', 'ticketmaster', 'spotify'] as const
export type MediaSource = (typeof MEDIA_SOURCES)[number]

export type MediaSummary = {
  kind: MediaKind
  source: MediaSource
  /** ID bei der Quelle, immer als String (TMDB liefert Zahlen) */
  id: string
  title: string
  /** Jahr (Film), Ort (Event), Künstler (Song), leer (Künstler) */
  subtitle: string
  imageUrl: string | null
}

export const TMDB_POSTER_BASE = 'https://image.tmdb.org/t/p/w200'
/** grösseres Poster für die Detailseite */
export const TMDB_POSTER_LARGE = 'https://image.tmdb.org/t/p/w500'

export function movieToSummary(m: Movie): MediaSummary {
  return {
    kind: m.type === 'serie' ? 'series' : 'movie',
    source: 'tmdb',
    id: String(m.id),
    title: m.title,
    subtitle: m.year,
    imageUrl: m.posterPath ? TMDB_POSTER_BASE + m.posterPath : null,
  }
}

export function eventToSummary(e: TmEvent): MediaSummary {
  return {
    kind: 'event',
    source: 'ticketmaster',
    id: e.id,
    title: e.title,
    subtitle: [e.venue, e.city].filter(Boolean).join(', '),
    imageUrl: e.imageUrl,
  }
}

export function trackToSummary(t: SpotifyTrack): MediaSummary {
  return { kind: 'track', source: 'spotify', id: t.id, title: t.title, subtitle: t.artist, imageUrl: t.imageUrl }
}

export function artistToSummary(a: SpotifyArtist): MediaSummary {
  return { kind: 'artist', source: 'spotify', id: a.id, title: a.name, subtitle: '', imageUrl: a.imageUrl }
}

export function albumToSummary(a: SpotifyAlbum): MediaSummary {
  return { kind: 'album', source: 'spotify', id: a.id, title: a.title, subtitle: a.artist, imageUrl: a.imageUrl }
}
