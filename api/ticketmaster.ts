import { EVENT_CATEGORIES } from '../shared/media.js'
import { getEvent, searchEvents } from '../lib/events/ticketmaster.js'
import { badRequest, errorResponse, ok, ONE_DAY } from '../lib/http.js'

// Events von Ticketmaster (Schweiz)
//
//   GET /api/ticketmaster?q=&city=&from=&to=&category=
//                                              Suche, alle Angaben optional → { results: TmEvent[] }
//                                              from/to im Format YYYY-MM-DD, category music|sports|arts
//                                              ohne Angaben: nächste kommende Events
//   GET /api/ticketmaster?id=<id>              Detailansicht → TmEvent
//
// Antworten werden 24 h im Vercel-CDN zwischengespeichert

const MAX_TEXT_LENGTH = 100
// Ticketmaster-IDs bestehen aus Buchstaben, Ziffern, - und _. Die Prüfung verhindert,
// dass über die ID ein anderer Pfad der Ticketmaster-API aufgerufen wird.
const EVENT_ID = /^[A-Za-z0-9_-]{1,64}$/

/** Echtes Kalenderdatum im Format YYYY-MM-DD (lehnt z. B. 2026-02-30 ab) */
function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams

  try {
    if (params.has('id')) {
      const id = params.get('id') ?? ''
      if (!EVENT_ID.test(id)) return badRequest('Ungültige Event-ID')
      return ok(await getEvent(id), ONE_DAY)
    }

    const keyword = params.get('q')?.trim() ?? ''
    const city = params.get('city')?.trim() ?? ''
    const from = params.get('from') ?? ''
    const to = params.get('to') ?? ''
    const category = EVENT_CATEGORIES.find((c) => c === params.get('category'))

    if (keyword.length > MAX_TEXT_LENGTH) return badRequest(`Suchbegriff ist länger als ${MAX_TEXT_LENGTH} Zeichen`)
    if (city.length > MAX_TEXT_LENGTH) return badRequest(`Stadt ist länger als ${MAX_TEXT_LENGTH} Zeichen`)
    if (from && !isDate(from)) return badRequest('from im Format JJJJ-MM-TT erwartet')
    if (to && !isDate(to)) return badRequest('to im Format JJJJ-MM-TT erwartet')
    if (from && to && from > to) return badRequest('from muss vor oder gleich to sein')
    if (params.get('category') && !category) {
      return badRequest(`category muss ${EVENT_CATEGORIES.join(', ')} sein`)
    }

    const results = await searchEvents({
      keyword: keyword || undefined,
      city: city || undefined,
      from: from || undefined,
      to: to || undefined,
      category,
    })
    return ok({ results }, ONE_DAY)
  } catch (err) {
    return errorResponse(err)
  }
}
