import type { TourCountry, TourDate } from '../../shared/media.js'
import { type TmRawEvent, ticketmaster } from './ticketmaster.js'

// Tour-Radar: kommende Konzerte eines Künstlers bei Ticketmaster
//  1. Mapping: Rohformat → TourDate, nur Konzerte des Künstlers selbst
//  2. Abruf: weltweit oder in einem Land

// ---------------------------------------------------------------------------
// 1. Mapping
// ---------------------------------------------------------------------------

/**
 * Nur Events, bei denen der Künstler selbst als Act eingetragen ist
 */
export function isByArtist(raw: TmRawEvent, artist: string): boolean {
  const name = artist.trim().toLowerCase()
  return (raw._embedded?.attractions ?? []).some((a) => a.name?.trim().toLowerCase() === name)
}

export function normalizeTourDate(raw: TmRawEvent): TourDate {
  const venue = raw._embedded?.venues?.[0]
  return {
    id: raw.id,
    date: raw.dates?.start?.localDate ?? '',
    time: raw.dates?.start?.localTime ?? null,
    city: venue?.city?.name ?? '',
    country: venue?.country?.countryCode ?? '',
    venue: venue?.name ?? 'Unbekannter Ort',
    // z. B. Online Streams bleiben sichtbar, aber explizit gekennzeichnet
    online: (raw.classifications ?? []).some((c) => c.subType?.name === 'Virtual'),
    ticketsAvailable: raw.dates?.status?.code === 'onsale',
    url: raw.url ?? '',
  }
}

/**
 * Ticketmaster führt dasselbe Konzert teils mehrfach
 * Nur das erste Konzert pro Tag und Stadt
 */
export function uniqueDates(dates: TourDate[]): TourDate[] {
  const seen = new Set<string>()
  return dates.filter((d) => {
    const key = `${d.date}|${d.city}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

// ---------------------------------------------------------------------------
// 2. Abruf
// ---------------------------------------------------------------------------

const MUSIC_SEGMENT = 'KZFzniwnSyZfZ7v7nJ'
/** Höchstens so viele Konzerte pro Künstler */
const MAX_DATES = 5

/** Kommende Konzerte eines Künstlers, nach Datum sortiert; ohne Land weltweit */
export async function tourDates(artist: string, country?: TourCountry): Promise<TourDate[]> {
  const page = await ticketmaster<{ _embedded?: { events?: TmRawEvent[] } }>('/events.json', {
    keyword: artist,
    segmentId: MUSIC_SEGMENT,
    sort: 'date,asc',
    size: '50',
    ...(country && { countryCode: country }),
  })
  const events = (page._embedded?.events ?? []).filter((raw) => isByArtist(raw, artist))
  return uniqueDates(events.map(normalizeTourDate)).slice(0, MAX_DATES)
}
