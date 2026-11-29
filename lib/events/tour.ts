import type { TourDate } from '../../shared/media.js'
import { type TmRawEvent, ticketmaster } from './ticketmaster.js'

// Tour-Radar: kommende Konzerte eines Künstlers bei Ticketmaster
//  1. Mapping: Rohformat → TourDate, nur Konzerte des Künstlers selbst
//  2. Abruf: weltweit

// ---------------------------------------------------------------------------
// 1. Mapping
// ---------------------------------------------------------------------------

/**
 * Nur Events, bei denen der Künstler selbst als Act eingetragen ist. Die Stichwortsuche
 * liefert sonst auch Tribute-Bands, z. B. «Miss Americana – A Tribute to Taylor Swift».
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
    ticketsAvailable: raw.dates?.status?.code === 'onsale',
    url: raw.url ?? '',
  }
}

/**
 * Ticketmaster führt dasselbe Konzert teils mehrfach, z. B. Premium-Pakete unter einem eigenen Ort
 * («Ziggo Dome Club» neben «Ziggo Dome»): nur das erste Konzert pro Tag und Stadt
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

/** Kommende Konzerte eines Künstlers weltweit, nach Datum sortiert */
export async function tourDates(artist: string): Promise<TourDate[]> {
  const page = await ticketmaster<{ _embedded?: { events?: TmRawEvent[] } }>('/events.json', {
    keyword: artist,
    segmentId: MUSIC_SEGMENT,
    sort: 'date,asc',
    size: '50',
  })
  const events = (page._embedded?.events ?? []).filter((raw) => isByArtist(raw, artist))
  return uniqueDates(events.map(normalizeTourDate)).slice(0, MAX_DATES)
}
