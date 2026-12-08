import { currentMemberId, profileRequired } from '../auth/currentMember.js'
import { badRequest, errorResponse, notFound, ok } from '../http.js'
import { logActivity } from '../activities/activities.js'
import { getMovie } from '../movies/tmdb.js'
import { addToList, listTracked, removeFromList } from '../movies/tracked.js'
import { movieListSchema, validate } from '../validation.js'

// Favoriten (persönlich) und Watchlist (gemeinsam) für Filme und Serien
//
//   GET /api/movies   → { results: TrackedMovie[] }, eigene Favoriten und gemeinsame Watchlist, zuletzt geänderte zuerst
//   PUT /api/movies   { "tmdbId": 10, "type": "film|serie", "list": "favorite|watchlist", "active": true|false }
//                     auf die Liste setzen → { movie: Movie }, von der Liste nehmen → { movie: null }
//
// Beim Merken holt der Server den Film selbst bei TMDB und speichert eine Kopie.

export async function GET(request: Request): Promise<Response> {
  try {
    const memberId = await currentMemberId(request)
    if (!memberId) return profileRequired()
    return ok({ results: await listTracked(memberId) })
  } catch (err) {
    return errorResponse(err)
  }
}

export async function PUT(request: Request): Promise<Response> {
  const { data, error } = validate(movieListSchema, await request.json().catch(() => null))
  if (error !== undefined) return badRequest(error)
  const { tmdbId, type, list, active } = data

  try {
    const memberId = await currentMemberId(request)
    if (!memberId) return profileRequired()
    if (!active) {
      await removeFromList(tmdbId, type, list, memberId)
      return ok({ movie: null })
    }
    const movie = await getMovie(type, tmdbId)
    if (!movie) return notFound()
    await addToList(movie, list, memberId)
    if (list === 'favorite') await logActivity(memberId, 'movie_favorite', `hat ${movie.title} zu den Favoriten hinzugefügt`)
    else await logActivity(memberId, 'movie_watchlist', `hat ${movie.title} auf die Watchlist gesetzt`)
    return ok({ movie })
  } catch (err) {
    return errorResponse(err)
  }
}
