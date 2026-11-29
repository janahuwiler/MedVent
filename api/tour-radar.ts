import { tourDates } from '../lib/events/tour.js'
import { badRequest, ok, ONE_DAY, SourceError } from '../lib/http.js'
import { tourRadarSchema, validate } from '../lib/validation.js'
import type { ArtistTour } from '../shared/media.js'

// Tour-Radar: kommende Konzerte mehrerer Künstler
//
//   GET /api/tour-radar?artist=Muse&artist=Bastille   kommende Konzerte weltweit
//   → { results: ArtistTour[] }, dates = null, wenn Ticketmaster für diesen Künstler nicht antwortet
//
// Vollständige Antworten werden 24 h im CDN gespeichert, unvollständige nicht.

/** Gleichzeitige Anfragen an Ticketmaster (Grenze dort: 5 pro Sekunde) */
const PARALLEL = 3
/** Wartezeit, bevor eine wegen zu vieler Anfragen abgelehnte Abfrage wiederholt wird */
export const RETRY_DELAY_MS = 1000

/**
 * Konzerte eines Künstlers; lehnt Ticketmaster wegen zu vieler Anfragen ab (HTTP 429),
 * z. B. weil beide Spalten des Radars gleichzeitig laden, wird einmal neu versucht.
 */
async function tourDatesWithRetry(artist: string) {
  try {
    return await tourDates(artist)
  } catch (err) {
    if (!(err instanceof SourceError && err.status === 429)) throw err
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS))
    return tourDates(artist)
  }
}

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams
  const { data, error } = validate(tourRadarSchema, { artists: params.getAll('artist') })
  if (error !== undefined) return badRequest(error)

  const results: ArtistTour[] = []
  for (let i = 0; i < data.artists.length; i += PARALLEL) {
    const batch = data.artists.slice(i, i + PARALLEL)
    const settled = await Promise.allSettled(batch.map((artist) => tourDatesWithRetry(artist)))
    settled.forEach((outcome, j) => {
      if (outcome.status === 'rejected') console.error(`Tour-Radar: ${batch[j]} fehlgeschlagen`, outcome.reason)
      results.push({ artist: batch[j], dates: outcome.status === 'fulfilled' ? outcome.value : null })
    })
  }

  const complete = results.every((r) => r.dates !== null)
  return ok({ results }, complete ? ONE_DAY : 0)
}
