import type { EventCategory, TmEvent } from '../../shared/media.js'
import { fetchJson } from '../http.js'

// Ticketmaster – Events
//  1. Mapping: Rohformat → TmEvent
//  2. Abruf: Discovery API aufrufen und das Ergebnis mappen

// ---------------------------------------------------------------------------
// 1. Mapping
// ---------------------------------------------------------------------------

export type TmRawImage = { url: string; ratio?: string; width?: number }

export type TmRawVenue = {
  name?: string
  city?: { name?: string }
  postalCode?: string
  address?: { line1?: string }
}

/** Rohformat eines Events aus /discovery/v2/events.json bzw. /events/{id}.json */
export type TmRawEvent = {
  id: string
  name: string
  url?: string
  info?: string
  images?: TmRawImage[]
  dates?: {
    start?: { localDate?: string; localTime?: string }
    status?: { code?: string }
  }
  classifications?: { genre?: { name?: string } }[]
  _embedded?: { venues?: TmRawVenue[] }
}

/** Gewünschte Bildbreite: gross genug für Karten und Detailansicht, ohne unnötig viele Daten */
const IMAGE_WIDTH = 640

/**
 * Ticketmaster liefert dasselbe Bild in vielen Formaten und Grössen. Gewählt wird ein 16:9-Bild
 * mit mindestens IMAGE_WIDTH Pixeln Breite (das kleinste davon), sonst das grösste 16:9-Bild,
 * sonst irgendein Bild.
 */
export function pickImage(images: TmRawImage[] = []): string | null {
  const wide = images.filter((i) => i.ratio === '16_9').sort((a, b) => (a.width ?? 0) - (b.width ?? 0))
  const image = wide.find((i) => (i.width ?? 0) >= IMAGE_WIDTH) ?? wide.at(-1) ?? images[0]
  return image?.url ?? null
}

/** "Strasse, PLZ Ort" – leere Teile entfallen */
export function formatAddress(venue: TmRawVenue | undefined): string {
  const place = [venue?.postalCode, venue?.city?.name].filter(Boolean).join(' ')
  return [venue?.address?.line1, place].filter(Boolean).join(', ')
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
    address: formatAddress(venue),
    genre: raw.classifications?.[0]?.genre?.name ?? 'Sonstiges',
    ticketsAvailable: raw.dates?.status?.code === 'onsale',
    url: raw.url ?? '',
    imageUrl: pickImage(raw.images),
    description: raw.info ?? '',
  }
}

// ---------------------------------------------------------------------------
// 2. Abruf
// ---------------------------------------------------------------------------

const BASE_URL = 'https://app.ticketmaster.com/discovery/v2'
const COUNTRY = 'CH'
const PAGE_SIZE = '20'

/**
 * Kategorien als Segment-ID von Ticketmaster. Die ID statt des Namens (classificationName),
 * weil die Namenssuche auch Events anderer Kategorien liefert.
 */
const SEGMENT_IDS: Record<EventCategory, string> = {
  music: 'KZFzniwnSyZfZ7v7nJ',
  sports: 'KZFzniwnSyZfZ7v7nE',
  arts: 'KZFzniwnSyZfZ7v7na',
}

type Page = { _embedded?: { events?: TmRawEvent[] } }

/** Der API-Key wird nur serverseitig angehängt und erscheint nie in einer Antwort oder im Log. */
function ticketmaster<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const key = process.env.TICKETMASTER_API_KEY
  if (!key) throw new Error('TICKETMASTER_API_KEY fehlt (siehe .env.example).')

  const url = new URL(BASE_URL + path)
  // locale "*": Events unabhängig von ihrer Sprache
  for (const [k, v] of Object.entries({ apikey: key, locale: '*', ...params })) url.searchParams.set(k, v)
  return fetchJson<T>('ticketmaster', url)
}

export type EventSearch = {
  /** Suchbegriff, z. B. Künstler oder Eventname */
  keyword?: string
  city?: string
  /** YYYY-MM-DD, ab Tagesbeginn */
  from?: string
  /** YYYY-MM-DD, bis Tagesende */
  to?: string
  category?: EventCategory
}

/**
 * Eventsuche in der Schweiz, nach Datum sortiert
 * Ohne Angaben: die nächsten kommenden Events
 */
export async function searchEvents({ keyword, city, from, to, category }: EventSearch = {}): Promise<TmEvent[]> {
  const params: Record<string, string> = { countryCode: COUNTRY, sort: 'date,asc', size: PAGE_SIZE }
  if (keyword) params.keyword = keyword
  if (city) params.city = city
  if (category) params.segmentId = SEGMENT_IDS[category]
  // Ticketmaster verlangt das Format YYYY-MM-DDTHH:mm:ssZ (ohne Millisekunden)
  if (from) params.startDateTime = `${from}T00:00:00Z`
  if (to) params.endDateTime = `${to}T23:59:59Z`

  const page = await ticketmaster<Page>('/events.json', params)
  return (page._embedded?.events ?? []).map(normalizeEvent) // ohne Treffer fehlt _embedded ganz
}

/** Höchstzahl IDs pro Abfrage von getEvents */
export const MAX_IDS = 100

/**
 * Mehrere Events mit einer Anfrage laden, nach Datum sortiert
 * Unbekannte und vergangene Events fehlen im Ergebnis.
 */
export async function getEvents(ids: string[]): Promise<TmEvent[]> {
  const page = await ticketmaster<Page>('/events.json', { id: ids.join(','), sort: 'date,asc', size: String(MAX_IDS) })
  return (page._embedded?.events ?? []).map(normalizeEvent)
}

/** Detailansicht eines Events inkl. Veranstaltungsort */
export async function getEvent(id: string): Promise<TmEvent> {
  return normalizeEvent(await ticketmaster<TmRawEvent>(`/events/${encodeURIComponent(id)}.json`))
}
