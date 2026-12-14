import { currentMemberId, profileRequired } from '../auth/currentMember.js'
import { badRequest, errorResponse, notFound, ok } from '../http.js'
import { logActivity } from '../activities/activities.js'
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
    const title = await setVote(tmdbId, type, memberId, vote)
    if (title === null) return notFound('Der Titel steht nicht auf der Watchlist')
    // eine zurückgenommene Stimme erscheint nicht im Verlauf
    if (vote === 'up') await logActivity(memberId, 'movie_vote_up', `hat für ${title} gestimmt`)
    if (vote === 'down') await logActivity(memberId, 'movie_vote_down', `hat gegen ${title} gestimmt`)
    return ok({ vote })
  } catch (err) {
    return errorResponse(err)
  }
}
