import { badRequest, dbErrorResponse, errorResponse, ok, SourceError } from '../lib/http.js'
import { addFavorite, listFavorites, removeFavorite } from '../lib/music/favorites.js'
import { getArtist } from '../lib/music/spotify.js'
import { artistSchema, validate } from '../lib/validation.js'

// Gemerkte Künstler (gemeinsam für alle)
//
//   GET    /api/artist-favorites                                  → { results: SpotifyArtist[] }, alphabetisch
//   POST   /api/artist-favorites   { "spotifyArtistId": "<id>" }  merken → SpotifyArtist
//   DELETE /api/artist-favorites?spotifyArtistId=<id>             nicht mehr merken → { spotifyArtistId }
//
// Beim Merken holt der Server den Künstler selbst bei Spotify und speichert eine Kopie.

export async function GET(): Promise<Response> {
  try {
    return ok({ results: await listFavorites() })
  } catch (err) {
    return dbErrorResponse(err)
  }
}

export async function POST(request: Request): Promise<Response> {
  const { data, error } = validate(artistSchema, await request.json().catch(() => null))
  if (error !== undefined) return badRequest(error)

  try {
    const artist = await getArtist(data.spotifyArtistId)
    await addFavorite(artist)
    return ok(artist)
  } catch (err) {
    return err instanceof SourceError ? errorResponse(err) : dbErrorResponse(err)
  }
}

export async function DELETE(request: Request): Promise<Response> {
  const spotifyArtistId = new URL(request.url).searchParams.get('spotifyArtistId')
  const { data, error } = validate(artistSchema, { spotifyArtistId })
  if (error !== undefined) return badRequest(error)

  try {
    await removeFavorite(data.spotifyArtistId)
    return ok(data)
  } catch (err) {
    return dbErrorResponse(err)
  }
}
