import type { Movie } from '../../shared/media.js'

// Mapping TMDB → Movie (#36 · PSP 2.3.3). Regeln: docs/mapping-regeln.md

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
