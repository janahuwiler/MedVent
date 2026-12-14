// Gemeinsames Medienmodell: wird von Frontend (src/) und Functions (api/, lib/) gemeinsam verwendet
//
// Aufbau:
//  1. Ein Typ pro Quelle (Movie, TmEvent, SpotifyArtist, SpotifyAlbum) –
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

/** Stimme auf der Watchlist: dafür oder dagegen */
export const VOTES = ['up', 'down'] as const
export type Vote = (typeof VOTES)[number]

/** Gespeicherter Film (Kopie) mit seinen Listen */
export type TrackedMovie = {
  movie: Movie
  isFavorite: boolean
  isWatchlist: boolean
  /** Stimmen auf der Watchlist; Schlüssel = Member.id, null = keine Stimme */
  votes: Record<string, Vote | null>
}

/** Geplanter Kinobesuch */
export type Appointment = {
  id: string
  /** TMDB-ID des Films */
  movieId: number
  movieTitle: string
  cinema: string
  /** YYYY-MM-DD */
  date: string
  /** HH:MM */
  time: string
  /** Member.id der Teilnehmenden */
  memberIds: string[]
}

/** Geplantes Konzert; pro Ticketmaster-Event höchstens eins */
export type ConcertPlan = {
  id: string
  event: TmEvent
  memberIds: string[]
}

/** Arten von Aktivitäten im Verlauf des Dashboards */
export const ACTIVITY_TYPES = [
  'movie_favorite',
  'movie_watchlist',
  'movie_vote_up',
  /** Stimme gegen einen Titel; eigene Art, damit der Verlauf sie anders darstellt */
  'movie_vote_down',
  'appointment_created',
  'concert_planned',
  'event_favorite',
  'artist_favorite',
] as const
export type ActivityType = (typeof ACTIVITY_TYPES)[number]

/** Eintrag im Verlauf; der Text beginnt nach dem Namen, z. B. "hat für Dune gestimmt" */
export type Activity = {
  id: string
  type: ActivityType
  /** Member.id, wer es getan hat; null bei älteren Einträgen ohne Profil */
  memberId: string | null
  text: string
  /** ISO-Zeitpunkt */
  createdAt: string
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
  genre: string
  ticketsAvailable: boolean
  url: string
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
  /** Online-Stream statt Konzert vor Ort (bei Ticketmaster als «Virtual» eingetragen) */
  online: boolean
  ticketsAvailable: boolean
  url: string
}

/** Länder, nach denen der Tour-Radar filtern kann (Ländercode von Ticketmaster) */
export const TOUR_COUNTRIES = [
  { value: 'CH', label: 'Schweiz' },
  { value: 'DE', label: 'Deutschland' },
  { value: 'AT', label: 'Österreich' },
  { value: 'FR', label: 'Frankreich' },
  { value: 'IT', label: 'Italien' },
  { value: 'GB', label: 'Grossbritannien' },
  { value: 'ES', label: 'Spanien' },
  { value: 'PT', label: 'Portugal' },
] as const
export type TourCountry = (typeof TOUR_COUNTRIES)[number]['value']

/** Kommende Konzerte eines Künstlers; null = Ticketmaster hat für ihn nicht geantwortet */
export type ArtistTour = { artist: string; dates: TourDate[] | null }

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

// ---------------------------------------------------------------------------
// 2. Quellen und Bilder
// ---------------------------------------------------------------------------

/** Externe Datenquelle – nennt bei einer Störung die betroffene Quelle (siehe lib/http.ts) */
export type MediaSource = 'tmdb' | 'ticketmaster' | 'spotify'

/** Basis-URL der TMDB-Poster (Breite 200 px); dahinter kommt Movie.posterPath */
export const TMDB_POSTER_BASE = 'https://image.tmdb.org/t/p/w200'
