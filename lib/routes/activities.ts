import { listRecent } from '../activities/activities.js'
import { currentMemberId, profileRequired } from '../auth/currentMember.js'
import { errorResponse, ok } from '../http.js'

// Letzte Aktivitäten fürs Dashboard
//
//   GET /api/activities   → { results: Activity[] }, die neueste zuerst
//                           gemeinsame Aktivitäten aller und die eigenen Favoriten
//
// Geschrieben werden sie von den Endpunkten, die etwas ändern (movies, movie-votes, appointments,
// event-favorites, artist-favorites).

export async function GET(request: Request): Promise<Response> {
  try {
    const memberId = await currentMemberId(request)
    if (!memberId) return profileRequired()
    return ok({ results: await listRecent(memberId) })
  } catch (err) {
    return errorResponse(err)
  }
}
