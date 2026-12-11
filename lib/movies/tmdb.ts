import type { Movie } from '../../shared/media.js'
import { fetchJson } from '../http.js'

// TMDB – Filme und Serien
//  1. Mapping: Rohformat → Movie (reine Funktionen, Regeln siehe Dokumentation)
//  2. Abruf: TMDB-API aufrufen und das Ergebnis mappen

// ---------------------------------------------------------------------------
// 1. Mapping
// ---------------------------------------------------------------------------

/** Rohformat eines Treffers aus /search/multi, /trending/all/week oder /movie/now_playing */
export type TmdbRawItem = {
  id: number
  media_type?: 'movie' | 'tv' | 'person'
  title?: string
  name?: string
  release_date?: string
  first_air_date?: string
  genre_ids?: number[]
  vote_average?: number
  overview?: string
  poster_path?: string | null
}

export type TmdbGenre = { id: number; name: string }

/** Rohformat der Detailseite /movie/{id} bzw. /tv/{id}: Genres als Objekte, kein media_type */
export type TmdbRawDetail = Omit<TmdbRawItem, 'media_type' | 'genre_ids'> & { genres?: TmdbGenre[] }

/** Film- und Serien-Genres (/genre/movie/list, /genre/tv/list) zu einer Nachschlagetabelle zusammenführen */
export function buildGenreMap(...lists: TmdbGenre[][]): Record<number, string> {
  const map: Record<number, string> = {}
  for (const g of lists.flat()) map[g.id] = g.name
  return map
}

/** Liefert null für Personen und Einträge ohne Titel – diese werden verworfen. */
export function normalizeItem(raw: TmdbRawItem, genreMap: Record<number, string>): Movie | null {
  const isTv = raw.media_type === 'tv'
  const isMovie = raw.media_type === 'movie'
  if (!isTv && !isMovie) return null

  const title = isTv ? raw.name : raw.title
  if (!title) return null

  const date = isTv ? raw.first_air_date : raw.release_date
  const genreName = raw.genre_ids?.length ? genreMap[raw.genre_ids[0]] : undefined

  return {
    id: raw.id,
    title,
    type: isTv ? 'serie' : 'film',
    year: date ? date.slice(0, 4) : '–',
    genre: genreName ?? 'Unbekannt',
    rating: raw.vote_average ? Math.round(raw.vote_average * 10) / 10 : 0,
    overview: raw.overview ?? '',
    posterPath: raw.poster_path ?? null,
  }
}

/** Detailseite mappen – gleiche Regeln wie normalizeItem, der Typ kommt aus der Anfrage. */
export function normalizeDetail(raw: TmdbRawDetail, type: Movie['type']): Movie | null {
  const genres = raw.genres ?? []
  return normalizeItem(
    { ...raw, media_type: type === 'serie' ? 'tv' : 'movie', genre_ids: genres.map((g) => g.id) },
    buildGenreMap(genres),
  )
}

// ---------------------------------------------------------------------------
// 2. Abruf
// ---------------------------------------------------------------------------

const BASE_URL = 'https://api.themoviedb.org/3'
const LANGUAGE = 'de-DE'
const REGION = 'CH'

/** Höchstens so viele Seiten «Jetzt im Kino» (je 20 Filme); für die Schweiz sind es meist 2 bis 3 */
const MAX_CINEMA_PAGES = 10

type Page = { results: TmdbRawItem[]; total_pages?: number }

/** Der API-Key wird nur serverseitig angehängt und erscheint nie in einer Antwort oder im Log. */
function tmdb<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const key = process.env.TMDB_API_KEY
  if (!key) throw new Error('TMDB_API_KEY fehlt (siehe .env.example).')

  const url = new URL(BASE_URL + path)
  for (const [k, v] of Object.entries({ api_key: key, language: LANGUAGE, ...params })) url.searchParams.set(k, v)
  return fetchJson<T>('tmdb', url)
}

// Genres ändern sich praktisch nie: einmal pro Function-Instanz laden und wiederverwenden
let genrePromise: Promise<Record<number, string>> | null = null

export function getGenreMap(): Promise<Record<number, string>> {
  genrePromise ??= Promise.all([
    tmdb<{ genres: TmdbGenre[] }>('/genre/movie/list'),
    tmdb<{ genres: TmdbGenre[] }>('/genre/tv/list'),
  ])
    .then(([movie, tv]) => buildGenreMap(movie.genres, tv.genres))
    .catch((err: unknown) => {
      genrePromise = null // nächster Aufruf versucht es erneut
      throw err
    })
  return genrePromise
}

/** Nur für Tests: zwischengespeicherte Genres verwerfen */
export function clearGenreCache(): void {
  genrePromise = null
}

async function toMovies(items: TmdbRawItem[]): Promise<Movie[]> {
  const genres = await getGenreMap()
  return items.map((item) => normalizeItem(item, genres)).filter((m): m is Movie => m !== null)
}

/** Suche nach Filmen und Serien (Personen werden verworfen) */
export async function searchMovies(query: string): Promise<Movie[]> {
  const page = await tmdb<Page>('/search/multi', { query, include_adult: 'false' })
  return toMovies(page.results)
}

/** Beliebte Filme und Serien der Woche */
export async function trending(): Promise<Movie[]> {
  const page = await tmdb<Page>('/trending/all/week')
  return toMovies(page.results)
}

/** Aktuell im Kino in der Schweiz: alle Seiten, die erste nennt ihre Anzahl */
export async function nowPlaying(): Promise<Movie[]> {
  const load = (page: number) => tmdb<Page>('/movie/now_playing', { region: REGION, page: String(page) })
  const first = await load(1)
  const pageCount = Math.min(first.total_pages ?? 1, MAX_CINEMA_PAGES)
  const others = await Promise.all(Array.from({ length: pageCount - 1 }, (_, i) => load(i + 2)))

  // Verschiebt sich die Liste zwischen zwei Abfragen, kann ein Film auf zwei Seiten stehen
  const unique = new Map([first, ...others].flatMap((page) => page.results).map((item) => [item.id, item]))
  // Diese Liste enthält nur Filme und darum kein media_type
  return toMovies([...unique.values()].map((item) => ({ ...item, media_type: 'movie' as const })))
}

/** Einzelner Film oder Serie, z. B. zum Speichern als Favorit – null, wenn TMDB keinen Titel liefert. */
export async function getMovie(type: Movie['type'], id: number): Promise<Movie | null> {
  const raw = await tmdb<TmdbRawDetail>(type === 'serie' ? `/tv/${id}` : `/movie/${id}`)
  return normalizeDetail(raw, type)
}
