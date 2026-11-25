import { badRequest, dbErrorResponse, errorResponse, notFound, ok, SourceError } from '../lib/http.js'
import { getMovie } from '../lib/movies/tmdb.js'
import { addToList, listTracked, removeFromList } from '../lib/movies/tracked.js'
import { movieListSchema, validate } from '../lib/validation.js'

// Favoriten und Watchlist für Filme und Serien (gemeinsam für alle)
//
//   GET /api/movies   → { results: TrackedMovie[] }, zuletzt geänderte zuerst
//   PUT /api/movies   { "tmdbId": 10, "type": "film|serie", "list": "favorite|watchlist", "active": true|false }
//                     auf die Liste setzen → { movie: Movie }, von der Liste nehmen → { movie: null }
//
// Beim Merken holt der Server den Film selbst bei TMDB und speichert eine Kopie.

export async function GET(): Promise<Response> {
  try {
    return ok({ results: await listTracked() })
  } catch (err) {
    return dbErrorResponse(err)
  }
}

export async function PUT(request: Request): Promise<Response> {
  const { data, error } = validate(movieListSchema, await request.json().catch(() => null))
  if (error !== undefined) return badRequest(error)
  const { tmdbId, type, list, active } = data

  try {
    if (!active) {
      await removeFromList(tmdbId, type, list)
      return ok({ movie: null })
    }
    const movie = await getMovie(type, tmdbId)
    if (!movie) return notFound()
    await addToList(movie, list)
    return ok({ movie })
  } catch (err) {
    return err instanceof SourceError ? errorResponse(err) : dbErrorResponse(err)
  }
}
