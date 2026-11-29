import { badRequest, errorResponse, ok, ONE_DAY } from '../lib/http.js'
import { newReleases, searchMusic } from '../lib/music/spotify.js'

// Musik von Spotify
//
//   GET /api/spotify?q=<Suchbegriff>       Künstler und Alben  → { artists: SpotifyArtist[], albums: SpotifyAlbum[] }
//   GET /api/spotify?list=new-releases     neue Alben fürs Dashboard → { results: SpotifyAlbum[] }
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
      return ok(await searchMusic(query), ONE_DAY)
    }

    if (params.has('list')) {
      if (params.get('list') !== 'new-releases') return badRequest('list muss new-releases sein')
      return ok({ results: await newReleases() }, ONE_DAY)
    }

    return badRequest('Parameter q oder list erwartet')
  } catch (err) {
    return errorResponse(err)
  }
}
