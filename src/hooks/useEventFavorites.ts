import { createContext, useContext, useState } from 'react'
import type { TmEvent } from '../../shared/media.ts'
import { apiSend } from '../api/apiGet.ts'
import { useApi } from './useApi.ts'

// Favorisierte Events laden und ändern
//
// Die Events-Seite lädt sie einmal (useLoadEventFavorites) und stellt sie über den Context bereit.
// Zähler und Register lesen sie daraus (useEventFavorites) und sind dadurch immer gleich aktuell.

const PATH = '/api/event-favorites'

type EventFavorites = {
  /** null, solange die Favoriten nicht geladen sind */
  events: TmEvent[] | null
  /** Fehler beim Laden oder Speichern */
  error: string | null
  isFavorite: (id: string) => boolean
  toggle: (id: string) => Promise<void>
}

export const EventFavoritesContext = createContext<EventFavorites | null>(null)

export function useEventFavorites(): EventFavorites {
  const favorites = useContext(EventFavoritesContext)
  if (!favorites) throw new Error('useEventFavorites braucht den EventFavoritesContext (siehe EventsPage)')
  return favorites
}

export function useLoadEventFavorites(): EventFavorites {
  const state = useApi<{ results: TmEvent[] }>(PATH)
  const loaded = state.status === 'success' ? state.data.results : null
  // Liste nach einer Änderung, vorher gilt die geladene
  const [changed, setChanged] = useState<TmEvent[] | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  const events = changed ?? loaded
  const loadError = state.status === 'error' ? `Favoriten konnten nicht geladen werden: ${state.error}` : null

  function isFavorite(id: string) {
    return events?.some((event) => event.id === id) ?? false
  }

  async function toggle(id: string) {
    setSaveError(null)
    try {
      const added = isFavorite(id) ? null : await apiSend<TmEvent>('POST', PATH, { tmEventId: id })
      if (!added) await apiSend('DELETE', `${PATH}?tmEventId=${id}`)

      setChanged((current) => {
        const others = (current ?? loaded ?? []).filter((event) => event.id !== id)
        // nach Datum sortiert, wie die Liste aus der Datenbank
        return added ? [...others, added].sort((a, b) => a.date.localeCompare(b.date)) : others
      })
    } catch {
      setSaveError('Favorit konnte nicht gespeichert werden.')
    }
  }

  return { events, error: saveError ?? loadError, isFavorite, toggle }
}
