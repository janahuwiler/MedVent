import {
  albumToSummary,
  artistToSummary,
  eventToSummary,
  type MediaSource,
  type MediaSummary,
  movieToSummary,
} from '../shared/media.js'
import { searchEvents } from './events/ticketmaster.js'
import { searchMovies } from './movies/tmdb.js'
import { searchMusic } from './music/spotify.js'

// Suche über alle Bereiche
//
// Jeder Bereich ist eine Suchfunktion mit derselben Schnittstelle (Suchbegriff → MediaSummary[]).
// Eine neue Datenquelle wird angebunden, indem ein weiterer Eintrag in AREAS ergänzt wird;
// Endpunkt und Oberfläche bleiben unverändert

export const AREA_NAMES = ['movies', 'events', 'music'] as const
export type AreaName = (typeof AREA_NAMES)[number]

export type SearchArea = {
  name: AreaName
  source: MediaSource
  search(query: string): Promise<MediaSummary[]>
}

export const AREAS: SearchArea[] = [
  {
    name: 'movies',
    source: 'tmdb',
    search: async (query) => (await searchMovies(query)).map(movieToSummary),
  },
  {
    name: 'events',
    source: 'ticketmaster',
    search: async (query) => (await searchEvents({ keyword: query })).map(eventToSummary),
  },
  {
    name: 'music',
    source: 'spotify',
    search: async (query) => {
      const { artists, albums } = await searchMusic(query)
      return interleave([artists.map(artistToSummary), albums.map(albumToSummary)])
    },
  },
]

export type SearchResult = {
  results: MediaSummary[]
  /** Quellen, die nicht geantwortet haben – die übrigen Treffer werden trotzdem geliefert (NFA-08) */
  failed: MediaSource[]
}

/**
 * Treffer abwechselnd aus den Bereichen übernehmen (1. Film, 1. Event, 1. Musik, 2. Film …).
 * Jede Quelle sortiert selbst nach Relevanz; so stehen die besten Treffer aller Bereiche oben,
 * statt dass z. B. zuerst alle Filme kommen.
 */
export function interleave<T>(lists: T[][]): T[] {
  const result: T[] = []
  const longest = Math.max(0, ...lists.map((l) => l.length))
  for (let i = 0; i < longest; i++) for (const list of lists) if (i < list.length) result.push(list[i])
  return result
}

/** Alle gewählten Bereiche gleichzeitig abfragen; eine gestörte Quelle bricht die Suche nicht ab. */
export async function searchAll(query: string, areas: SearchArea[] = AREAS): Promise<SearchResult> {
  const settled = await Promise.allSettled(areas.map((area) => area.search(query)))

  const lists: MediaSummary[][] = []
  const failed: MediaSource[] = []
  settled.forEach((outcome, i) => {
    if (outcome.status === 'fulfilled') {
      lists.push(outcome.value)
    } else {
      console.error(`Suche: ${areas[i].source} fehlgeschlagen`, outcome.reason)
      failed.push(areas[i].source)
    }
  })

  return { results: interleave(lists), failed }
}
