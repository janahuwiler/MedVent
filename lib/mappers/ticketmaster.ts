import type { TmEvent } from '../../shared/media.js'

// Mapping Ticketmaster Discovery API → TmEvent

/** Rohformat eines Events aus /discovery/v2/events.json */
export type TmRawEvent = {
  id: string
  name: string
  url?: string
  dates?: {
    start?: { localDate?: string; localTime?: string }
    status?: { code?: string }
  }
  classifications?: { genre?: { name?: string } }[]
  _embedded?: {
    venues?: { name?: string; city?: { name?: string } }[]
  }
}

export function normalizeEvent(raw: TmRawEvent): TmEvent {
  const venue = raw._embedded?.venues?.[0]
  return {
    id: raw.id,
    title: raw.name,
    date: raw.dates?.start?.localDate ?? '',
    time: raw.dates?.start?.localTime ?? null,
    city: venue?.city?.name ?? '',
    venue: venue?.name ?? 'Unbekannter Ort',
    genre: raw.classifications?.[0]?.genre?.name ?? 'Sonstiges',
    ticketsAvailable: raw.dates?.status?.code === 'onsale',
    url: raw.url ?? '',
  }
}
