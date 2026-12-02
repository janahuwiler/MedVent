import { currentMemberId, profileRequired } from '../auth/currentMember.js'
import { badRequest, errorResponse, notFound, ok } from '../http.js'
import { setVote } from '../movies/tracked.js'
import { movieVoteSchema, validate } from '../validation.js'

// Abstimmung auf der gemeinsamen Watchlist – jedes Profil stimmt nur für sich selbst ab
//
//   PUT /api/movie-votes   { "tmdbId": 10, "type": "film|serie", "vote": "up|down|null" }
//                          → { vote }; null nimmt die eigene Stimme zurück
//

export async function PUT(request: Request): Promise<Response> {
  const { data, error } = validate(movieVoteSchema, await request.json().catch(() => null))
  if (error !== undefined) return badRequest(error)
  const { tmdbId, type, vote } = data

  try {
    const memberId = await currentMemberId(request)
    if (!memberId) return profileRequired()
    if (!(await setVote(tmdbId, type, memberId, vote))) return notFound('Der Titel steht nicht auf der Watchlist')
    return ok({ vote })
  } catch (err) {
    return errorResponse(err)
  }
}
