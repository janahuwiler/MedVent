import { createContext, useContext, useState } from 'react'
import type { ArtistTour, SpotifyArtist, TourCountry } from '../../../shared/media.ts'
import { queryString } from '../../api/apiGet.ts'
import type { SpotifyMe } from '../../components/SpotifyConnection.tsx'
import { type ApiState, useApi } from '../../hooks/useApi.ts'
import { datesOf, type RadarArtist, radarArtists } from './radarArtists.ts'

// Daten des Tour-Radars: Künstler beider Spalten und ihre Konzerte
//
// Die Events-Seite lädt sie einmal (useLoadTourRadar), damit der Zähler am Register auf jedem
// Register stimmt, und stellt sie über den Context dem Register «Tour-Radar» bereit (useTourRadar).

/** Höchstens so viele Künstler fragt eine Spalte ab (Grenze des Endpunkts) */
export const MAX_ARTISTS = 20

/** Eine Spalte: alle Künstler, die abgefragten und ihre Konzerte */
export type RadarColumnData = {
  artists: RadarArtist[]
  shown: RadarArtist[]
  tours: ApiState<{ results: ArtistTour[] }>
}

type TourRadar = {
  me: ApiState<SpotifyMe>
  favoritesState: ApiState<{ results: SpotifyArtist[] }>
  /** true, sobald Spotify-Künstler und Lieblingskünstler geladen sind (auch bei Fehler) */
  ready: boolean
  connected: boolean
  detected: RadarColumnData
  favorites: RadarColumnData
  /** Künstler mit mindestens einem kommenden Konzert (im gewählten Land) */
  onTour: number | undefined
  /** gewähltes Land, "" = weltweit; bleibt beim Wechsel der Register erhalten */
  country: TourCountry | ''
  setCountry: (country: TourCountry | '') => void
}

export const TourRadarContext = createContext<TourRadar | null>(null)

export function useTourRadar(): TourRadar {
  const value = useContext(TourRadarContext)
  if (!value) throw new Error('useTourRadar braucht den TourRadarContext (siehe EventsPage)')
  return value
}

function tourPath(artists: RadarArtist[], country: TourCountry | ''): string | null {
  if (artists.length === 0) return null
  const params = artists.map(({ artist }): [string, string] => ['artist', artist.name])
  if (country) params.push(['country', country])
  return `/api/tour-radar?${queryString(params)}`
}

/** Konzerte erst abfragen, wenn feststeht, welcher Künstler in welche Spalte gehört */
function useColumn(artists: RadarArtist[], ready: boolean, country: TourCountry | ''): RadarColumnData {
  const shown = artists.slice(0, MAX_ARTISTS)
  const tours = useApi<{ results: ArtistTour[] }>(ready ? tourPath(shown, country) : null)
  return { artists, shown, tours }
}

/** Anzahl abgefragter Künstler mit Konzerten; undefined, solange noch geladen wird */
function countOnTour({ shown, tours }: RadarColumnData): number | undefined {
  if (tours.status === 'loading') return undefined
  if (tours.status !== 'success') return 0
  return shown.filter(({ artist }) => (datesOf(tours.data.results, artist.name)?.length ?? 0) > 0).length
}

export function useLoadTourRadar(): TourRadar {
  const favoritesState = useApi<{ results: SpotifyArtist[] }>('/api/artist-favorites')
  const me = useApi<SpotifyMe>('/api/spotify-me')
  const [country, setCountry] = useState<TourCountry | ''>('')

  const ready = favoritesState.status !== 'loading' && me.status !== 'loading'
  const connected = me.status === 'success' && me.data.connected
  // jeder Künstler steht nur in einer Spalte und zählt darum nur einmal
  const columns = radarArtists(
    connected ? (me.data.artists ?? []) : [],
    favoritesState.status === 'success' ? favoritesState.data.results : [],
  )
  const detected = useColumn(columns.detected, ready, country)
  const favorites = useColumn(columns.favorites, ready, country)

  const fromSpotify = countOnTour(detected)
  const fromFavorites = countOnTour(favorites)
  const onTour = ready && fromSpotify !== undefined && fromFavorites !== undefined ? fromSpotify + fromFavorites : undefined

  return { me, favoritesState, ready, connected, detected, favorites, onTour, country, setCountry }
}
