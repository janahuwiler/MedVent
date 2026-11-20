import { getMovie, nowPlaying, searchMovies, trending } from '../lib/movies/tmdb.js'
import { badRequest, errorResponse, notFound, ok, ONE_DAY } from '../lib/http.js'

// Filme und Serien von TMDB
//
//   GET /api/tmdb?q=<Suchbegriff>             Suche                 → { results: Movie[] }
//   GET /api/tmdb?list=trending|now-playing   Listen fürs Dashboard → { results: Movie[] }
//   GET /api/tmdb?type=film|serie&id=<id>     Detailansicht         → Movie
//
// Antworten werden 24 h im Vercel-CDN zwischengespeichert

const MAX_QUERY_LENGTH = 100

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams

  try {
    if (params.has('q')) {
      const query = params.get('q')?.trim() ?? ''
      if (!query) return badRequest('Suchbegriff fehlt')
      if (query.length > MAX_QUERY_LENGTH) return badRequest(`Suchbegriff ist länger als ${MAX_QUERY_LENGTH} Zeichen`)
      return ok({ results: await searchMovies(query) }, ONE_DAY)
    }

    if (params.has('list')) {
      const list = params.get('list')
      if (list === 'trending') return ok({ results: await trending() }, ONE_DAY)
      if (list === 'now-playing') return ok({ results: await nowPlaying() }, ONE_DAY)
      return badRequest('list muss trending oder now-playing sein')
    }

    if (params.has('id')) {
      const type = params.get('type')
      const id = Number(params.get('id'))
      if (type !== 'film' && type !== 'serie') return badRequest('type muss film oder serie sein')
      if (!Number.isInteger(id) || id <= 0) return badRequest('id muss eine positive ganze Zahl sein')
      const movie = await getMovie(type, id)
      return movie ? ok(movie, ONE_DAY) : notFound()
    }

    return badRequest('Parameter q, list oder type und id erwartet')
  } catch (err) {
    return errorResponse(err)
  }
}
