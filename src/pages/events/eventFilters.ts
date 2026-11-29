import { EVENT_CATEGORIES, type EventCategory } from '../../../shared/media.ts'
import { queryString } from '../../api/apiGet.ts'

// Filter der Veranstaltungen: Auswahlwerte, Lesen aus der Adresse und Abfrage für die API
//
// Die Filter stehen in der Adresse (/events?stadt=Zürich&zeitraum=wochenende),
// damit Neuladen, «Zurück» und Teilen des Links funktionieren

export const PERIODS = [
  { value: 'heute', label: 'Heute' },
  { value: 'wochenende', label: 'Dieses Wochenende' },
  { value: '30-tage', label: 'Nächste 30 Tage' },
  { value: 'eigener', label: 'Eigener Zeitraum' },
] as const
export type Period = (typeof PERIODS)[number]['value']

// Schreibweise wie bei Ticketmaster: «Genf» oder «Geneva» liefern dort keine Treffer
export const CITIES = [
  { value: 'Basel', label: 'Basel' },
  { value: 'Bern', label: 'Bern' },
  { value: 'Dübendorf', label: 'Dübendorf' },
  { value: 'Genève', label: 'Genf' },
  { value: 'Langenthal', label: 'Langenthal' },
  { value: 'Lausanne', label: 'Lausanne' },
  { value: 'Prilly-Lausanne', label: 'Prilly (Lausanne)' },
  { value: 'Zürich', label: 'Zürich' },
]

const CATEGORY_LABELS: Record<EventCategory, string> = {
  music: 'Musik',
  sports: 'Sport',
  arts: 'Theater & Kunst',
}
export const CATEGORIES = EVENT_CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] }))

/** Namen der Filter in der Adresse */
export const FILTER_PARAMS = ['zeitraum', 'von', 'bis', 'stadt', 'kategorie'] as const
export type FilterParam = (typeof FILTER_PARAMS)[number]

export type EventFilters = {
  period: Period | ''
  /** nur beim eigenen Zeitraum, YYYY-MM-DD */
  from: string
  to: string
  city: string
  category: string
}

/** Liest die Filter aus der Adresse; unbekannte Werte werden ignoriert. */
export function readFilters(params: URLSearchParams): EventFilters {
  const period = PERIODS.find((p) => p.value === params.get('zeitraum'))?.value ?? ''
  const custom = period === 'eigener'
  return {
    period,
    from: custom ? (params.get('von') ?? '') : '',
    to: custom ? (params.get('bis') ?? '') : '',
    city: CITIES.find((c) => c.value === params.get('stadt'))?.value ?? '',
    category: CATEGORIES.find((c) => c.value === params.get('kategorie'))?.value ?? '',
  }
}

/** Anzahl gesetzter Filter, für «Filter (2)» */
export function countFilters({ period, city, category }: EventFilters): number {
  return [period, city, category].filter(Boolean).length
}

/** Datum als YYYY-MM-DD in der Zeitzone des Geräts */
function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

/** Erster und letzter Tag des gewählten Zeitraums, "" = offen */
export function dateRange({ period, from, to }: EventFilters, today: Date): { from: string; to: string } {
  switch (period) {
    case 'heute':
      return { from: toIsoDate(today), to: toIsoDate(today) }
    case 'wochenende': {
      // Samstag und Sonntag; am Sonntag nur noch der Sonntag selbst
      const daysToSunday = (7 - today.getDay()) % 7
      const daysToSaturday = Math.max(0, daysToSunday - 1)
      return { from: toIsoDate(addDays(today, daysToSaturday)), to: toIsoDate(addDays(today, daysToSunday)) }
    }
    case '30-tage':
      return { from: toIsoDate(today), to: toIsoDate(addDays(today, 30)) }
    case 'eigener':
      return { from, to }
    default:
      return { from: '', to: '' }
  }
}

/** Adresse der API-Abfrage; leere Angaben entfallen */
export function eventsApiPath(query: string, filters: EventFilters, today: Date): string {
  const { from, to } = dateRange(filters, today)
  const params = new URLSearchParams()
  for (const [name, value] of Object.entries({
    q: query,
    city: filters.city,
    from,
    to,
    category: filters.category,
  })) {
    if (value) params.set(name, value)
  }
  return params.size > 0 ? `/api/ticketmaster?${queryString(params)}` : '/api/ticketmaster'
}
