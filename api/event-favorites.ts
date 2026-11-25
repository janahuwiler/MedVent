import type { EventFavoriteDoc } from '../lib/db/models.js'
import { checkEvent } from '../lib/db/validation.js'
import { addFavorite, listFavorites, removeFavorite } from '../lib/events/favorites.js'
import { getEvent } from '../lib/events/ticketmaster.js'
import { badRequest, dbErrorResponse, errorResponse, ok, SourceError } from '../lib/http.js'

// Gemerkte Events (gemeinsam für alle)
//
//   GET    /api/event-favorites                             → { results: TmEvent[] }, nach Datum
//   POST   /api/event-favorites   { "tmEventId": "<id>" }   merken → TmEvent
//   DELETE /api/event-favorites?tmEventId=<id>              nicht mehr merken → { tmEventId }
//
// Beim Merken holt der Server das Event selbst bei Ticketmaster und speichert eine Kopie.
// So gelangen keine ungeprüften Daten aus dem Browser in die Datenbank.

export async function GET(): Promise<Response> {
  try {
    return ok({ results: await listFavorites() })
  } catch (err) {
    return dbErrorResponse(err)
  }
}

export async function POST(request: Request): Promise<Response> {
  const body: unknown = await request.json().catch(() => null)
  const error = checkEvent(body)
  if (error) return badRequest(error)

  try {
    const event = await getEvent((body as EventFavoriteDoc).tmEventId)
    await addFavorite(event)
    return ok(event)
  } catch (err) {
    return err instanceof SourceError ? errorResponse(err) : dbErrorResponse(err)
  }
}

export async function DELETE(request: Request): Promise<Response> {
  const tmEventId = new URL(request.url).searchParams.get('tmEventId') ?? ''
  const error = checkEvent({ tmEventId })
  if (error) return badRequest(error)

  try {
    await removeFavorite(tmEventId)
    return ok({ tmEventId })
  } catch (err) {
    return dbErrorResponse(err)
  }
}
