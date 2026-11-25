import type { EventFavoriteDoc } from '../lib/db/models.js'
import { checkEvent } from '../lib/db/validation.js'
import { addFavorite, listFavoriteIds, removeFavorite } from '../lib/events/favorites.js'
import { badRequest, dbErrorResponse, ok } from '../lib/http.js'

// Gemerkte Events (gemeinsam für alle), zuletzt gemerkte zuerst
//
//   GET    /api/event-favorites                               → { ids: string[] }
//   POST   /api/event-favorites   { "tmEventId": "<id>" }     merken
//   DELETE /api/event-favorites?tmEventId=<id>                nicht mehr merken
//
// POST und DELETE antworten mit { ids } nach der Änderung. Nichts davon wird im CDN gespeichert.

const respond = async () => ok({ ids: await listFavoriteIds() })

export async function GET(): Promise<Response> {
  try {
    return await respond()
  } catch (err) {
    return dbErrorResponse(err)
  }
}

export async function POST(request: Request): Promise<Response> {
  const body: unknown = await request.json().catch(() => null)
  const error = checkEvent(body)
  if (error) return badRequest(error)

  try {
    await addFavorite((body as EventFavoriteDoc).tmEventId)
    return await respond()
  } catch (err) {
    return dbErrorResponse(err)
  }
}

export async function DELETE(request: Request): Promise<Response> {
  const tmEventId = new URL(request.url).searchParams.get('tmEventId') ?? ''
  const error = checkEvent({ tmEventId })
  if (error) return badRequest(error)

  try {
    await removeFavorite(tmEventId)
    return await respond()
  } catch (err) {
    return dbErrorResponse(err)
  }
}
