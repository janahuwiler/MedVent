import { createContext, useContext, useState } from 'react'
import type { Movie, MovieList, TrackedMovie } from '../../shared/media.ts'
import { apiSend } from '../api/apiGet.ts'
import { useApi } from './useApi.ts'

// Favoriten und Watchlist laden und ändern
//
// Die Filme-Seite lädt sie einmal (useLoadTrackedMovies) und stellt sie über den Context bereit.
// Zähler, Karten und Register lesen sie daraus (useTrackedMovies) und sind dadurch immer gleich aktuell.

const PATH = '/api/movies'

type TrackedMovies = {
  /** null, solange die Listen nicht geladen sind */
  favorites: Movie[] | null
  watchlist: Movie[] | null
  /** Fehler beim Laden oder Speichern */
  error: string | null
  isOnList: (movie: Movie, list: MovieList) => boolean
  toggle: (movie: Movie, list: MovieList) => Promise<void>
}

export const TrackedMoviesContext = createContext<TrackedMovies | null>(null)

export function useTrackedMovies(): TrackedMovies {
  const tracked = useContext(TrackedMoviesContext)
  if (!tracked) throw new Error('useTrackedMovies braucht den TrackedMoviesContext (siehe MoviesPage)')
  return tracked
}

// Film und Serie haben bei TMDB getrennte ID-Bereiche
const isSame = (a: Movie, b: Movie) => a.id === b.id && a.type === b.type

const isOn = (entry: TrackedMovie, list: MovieList) => (list === 'favorite' ? entry.isFavorite : entry.isWatchlist)

export function useLoadTrackedMovies(): TrackedMovies {
  const state = useApi<{ results: TrackedMovie[] }>(PATH)
  const loaded = state.status === 'success' ? state.data.results : null
  // Einträge nach einer Änderung, vorher gelten die geladenen
  const [changed, setChanged] = useState<TrackedMovie[] | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  const entries = changed ?? loaded
  const loadError = state.status === 'error' ? `Favoriten konnten nicht geladen werden: ${state.error}` : null

  const moviesOn = (list: MovieList) => entries && entries.filter((e) => isOn(e, list)).map((e) => e.movie)

  function isOnList(movie: Movie, list: MovieList) {
    return entries?.some((e) => isSame(e.movie, movie) && isOn(e, list)) ?? false
  }

  async function toggle(movie: Movie, list: MovieList) {
    const active = !isOnList(movie, list)
    setSaveError(null)
    try {
      const saved = await apiSend<{ movie: Movie | null }>('PUT', PATH, {
        tmdbId: movie.id,
        type: movie.type,
        list,
        active,
      })
      setChanged((current) => {
        const all = current ?? loaded ?? []
        const old = all.find((e) => isSame(e.movie, movie))
        const entry: TrackedMovie = {
          movie: saved.movie ?? movie,
          isFavorite: list === 'favorite' ? active : (old?.isFavorite ?? false),
          isWatchlist: list === 'watchlist' ? active : (old?.isWatchlist ?? false),
        }
        // zuletzt geänderte zuerst, wie die Liste aus der Datenbank
        return [entry, ...all.filter((e) => !isSame(e.movie, movie))]
      })
    } catch {
      setSaveError('Änderung konnte nicht gespeichert werden.')
    }
  }

  return {
    favorites: moviesOn('favorite'),
    watchlist: moviesOn('watchlist'),
    error: saveError ?? loadError,
    isOnList,
    toggle,
  }
}
