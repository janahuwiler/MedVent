import { badRequest, errorResponse, ok, ONE_DAY } from '../lib/http.js'
import { AREA_NAMES, AREAS, type AreaName, searchAll } from '../lib/search.js'

// Suche über alle Bereiche
//
//   GET /api/search?q=<Suchbegriff>                     Filme, Events und Musik
//   GET /api/search?q=<Suchbegriff>&areas=movies,music  nur die gewählten Bereiche
//
//   → { results: MediaSummary[], failed: MediaSource[] }
//
// Fällt eine Quelle aus, enthält "failed" ihren Namen und die übrigen Treffer werden geliefert
// (HTTP 200). Nur wenn alle gewählten Quellen ausfallen, antwortet der Endpunkt mit 502.
// Vollständige Antworten werden 24 h im CDN gespeichert, unvollständige nicht – sonst bliebe
// eine kurze Störung einen ganzen Tag sichtbar.

const MAX_QUERY_LENGTH = 100

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams

  const query = params.get('q')?.trim() ?? ''
  if (!query) return badRequest('Suchbegriff fehlt')
  if (query.length > MAX_QUERY_LENGTH) return badRequest(`Suchbegriff ist länger als ${MAX_QUERY_LENGTH} Zeichen`)

  const requested = (params.get('areas') ?? AREA_NAMES.join(',')).split(',').map((a) => a.trim())
  const unknown = requested.find((a) => !(AREA_NAMES as readonly string[]).includes(a))
  if (unknown !== undefined) return badRequest(`Unbekannter Bereich: ${unknown} (erlaubt: ${AREA_NAMES.join(', ')})`)
  const areas = AREAS.filter((area) => requested.includes(area.name as AreaName))

  try {
    const result = await searchAll(query, areas)
    if (result.failed.length === areas.length) {
      return Response.json({ error: 'Datenquellen nicht erreichbar', ...result }, { status: 502 })
    }
    return ok(result, result.failed.length ? 0 : ONE_DAY)
  } catch (err) {
    return errorResponse(err)
  }
}
