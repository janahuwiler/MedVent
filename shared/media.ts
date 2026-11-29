// Gemeinsames Medienmodell: wird von Frontend (src/) und Functions (api/, lib/) gemeinsam verwendet
//
// Aufbau:
//  1. Ein Typ pro Quelle (Movie, TmEvent, SpotifyTrack, SpotifyArtist, SpotifyAlbum) –
//     das Ergebnis des Mappings in lib/movies/tmdb.ts, lib/events/ticketmaster.ts, lib/music/spotify.ts
//  2. Quellen und Bilder – Name der Datenquelle, Basis-URL der TMDB-Poster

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

/** Listen, auf denen ein Film stehen kann */
export const MOVIE_LISTS = ['favorite', 'watchlist'] as const
export type MovieList = (typeof MOVIE_LISTS)[number]

/** Gespeicherter Film (Kopie) mit seinen Listen */
export type TrackedMovie = {
  movie: Movie
  isFavorite: boolean
  isWatchlist: boolean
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

/** Hauptkategorien, nach denen sich Events filtern lassen */
export const EVENT_CATEGORIES = ['music', 'sports', 'arts'] as const
export type EventCategory = (typeof EVENT_CATEGORIES)[number]

/** Konzert eines Künstlers für den Tour-Radar (weltweit, darum mit Land) */
export type TourDate = {
  id: string
  /** YYYY-MM-DD, "" wenn unbekannt */
  date: string
  /** HH:MM:SS, null wenn unbekannt */
  time: string | null
  city: string
  /** Ländercode, z. B. CH, "" wenn unbekannt */
  country: string
  venue: string
  ticketsAvailable: boolean
  url: string
}

/** Kommende Konzerte eines Künstlers; null = Ticketmaster hat für ihn nicht geantwortet */
export type ArtistTour = { artist: string; dates: TourDate[] | null }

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
// 2. Quellen und Bilder
// ---------------------------------------------------------------------------

/** Externe Datenquelle – nennt bei einer Störung die betroffene Quelle (siehe lib/http.ts) */
export type MediaSource = 'tmdb' | 'ticketmaster' | 'spotify'

/** Basis-URL der TMDB-Poster (Breite 200 px); dahinter kommt Movie.posterPath */
export const TMDB_POSTER_BASE = 'https://image.tmdb.org/t/p/w200'
