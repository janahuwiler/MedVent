import { currentMemberId, profileRequired } from '../auth/currentMember.js'
import { badRequest, errorResponse, ok } from '../http.js'
import { addFavorite, listFavorites, removeFavorite } from '../music/favorites.js'
import { logActivity } from '../activities/activities.js'
import { getArtist } from '../music/spotify.js'
import { artistSchema, validate } from '../validation.js'

// Gespeicherte Künstler des gewählten Profils
//
//   GET    /api/artist-favorites                                  → { results: SpotifyArtist[] }, alphabetisch
//   POST   /api/artist-favorites   { "spotifyArtistId": "<id>" }  als Favorit speichern → SpotifyArtist
//   DELETE /api/artist-favorites?spotifyArtistId=<id>             als Favorit entfernen → { spotifyArtistId }
//
// Beim Speichern holt der Server den Künstler selbst bei Spotify und speichert eine Kopie.

export async function GET(request: Request): Promise<Response> {
  try {
    const memberId = await currentMemberId(request)
    if (!memberId) return profileRequired()
    return ok({ results: await listFavorites(memberId) })
  } catch (err) {
    return errorResponse(err)
  }
}

export async function POST(request: Request): Promise<Response> {
  const { data, error } = validate(artistSchema, await request.json().catch(() => null))
  if (error !== undefined) return badRequest(error)

  try {
    const memberId = await currentMemberId(request)
    if (!memberId) return profileRequired()
    const artist = await getArtist(data.spotifyArtistId)
    await addFavorite(memberId, artist)
    await logActivity(memberId, 'artist_favorite', `hat ${artist.name} als Favorit gespeichert`)
    return ok(artist)
  } catch (err) {
    return errorResponse(err)
  }
}

export async function DELETE(request: Request): Promise<Response> {
  const spotifyArtistId = new URL(request.url).searchParams.get('spotifyArtistId')
  const { data, error } = validate(artistSchema, { spotifyArtistId })
  if (error !== undefined) return badRequest(error)

  try {
    const memberId = await currentMemberId(request)
    if (!memberId) return profileRequired()
    await removeFavorite(memberId, data.spotifyArtistId)
    return ok(data)
  } catch (err) {
    return errorResponse(err)
  }
}
