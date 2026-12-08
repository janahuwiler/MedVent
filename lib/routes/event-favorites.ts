import { currentMemberId, profileRequired } from '../auth/currentMember.js'
import { addFavorite, listFavorites, removeFavorite } from '../events/favorites.js'
import { logActivity } from '../activities/activities.js'
import { getEvent } from '../events/ticketmaster.js'
import { badRequest, errorResponse, ok } from '../http.js'
import { eventSchema, validate } from '../validation.js'

// Gespeicherte Events des gewählten Profils
//
//   GET    /api/event-favorites                             → { results: TmEvent[] }, nach Datum
//   POST   /api/event-favorites   { "tmEventId": "<id>" }   als Favorit speichern → TmEvent
//   DELETE /api/event-favorites?tmEventId=<id>              als Favorit entfernen → { tmEventId }
//
// Beim Favorit setzen holt der Server das Event selbst bei Ticketmaster und speichert eine Kopie.
// So gelangen keine ungeprüften Daten aus dem Browser in die Datenbank.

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
  const { data, error } = validate(eventSchema, await request.json().catch(() => null))
  if (error !== undefined) return badRequest(error)

  try {
    const memberId = await currentMemberId(request)
    if (!memberId) return profileRequired()
    const event = await getEvent(data.tmEventId)
    await addFavorite(memberId, event)
    await logActivity(memberId, 'event_favorite', `hat ${event.title} als Favorit gespeichert`)
    return ok(event)
  } catch (err) {
    return errorResponse(err)
  }
}

export async function DELETE(request: Request): Promise<Response> {
  const tmEventId = new URL(request.url).searchParams.get('tmEventId')
  const { data, error } = validate(eventSchema, { tmEventId })
  if (error !== undefined) return badRequest(error)

  try {
    const memberId = await currentMemberId(request)
    if (!memberId) return profileRequired()
    await removeFavorite(memberId, data.tmEventId)
    return ok(data)
  } catch (err) {
    return errorResponse(err)
  }
}
