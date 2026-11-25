import { useRef, useState } from 'react'
import { apiSend } from '../api/apiGet.ts'
import { useApi } from './useApi.ts'

// Favoritisierte Events laden und ändern
//
// Ein Klick auf das Herz wirkt sofort; schlägt das Speichern fehl, wird er zurückgenommen.

const PATH = '/api/event-favorites'

export type EventFavorites = {
  /** null, solange die Favoriten nicht geladen sind */
  ids: string[] | null
  /** Fehler beim Laden oder Speichern */
  error: string | null
  toggle: (id: string) => void
}

export function useEventFavorites(): EventFavorites {
  const state = useApi<{ ids: string[] }>(PATH)
  // Änderungen seit dem Laden: true = gemerkt, false = entfernt
  const [changes, setChanges] = useState<Record<string, boolean>>({})
  const [saveError, setSaveError] = useState<string | null>(null)
  // Events, deren Änderung gerade gespeichert wird – weitere Klicks werden so lange ignoriert
  const saving = useRef(new Set<string>())

  const loaded = state.status === 'success' ? state.data.ids : null
  const ids = loaded && [
    ...Object.keys(changes).filter((id) => changes[id] && !loaded.includes(id)),
    ...loaded.filter((id) => changes[id] !== false),
  ]

  async function save(id: string, favorite: boolean) {
    saving.current.add(id)
    setSaveError(null)
    setChanges((c) => ({ ...c, [id]: favorite }))
    try {
      if (favorite) await apiSend('POST', PATH, { tmEventId: id })
      else await apiSend('DELETE', `${PATH}?tmEventId=${encodeURIComponent(id)}`)
    } catch {
      setChanges((c) => ({ ...c, [id]: !favorite }))
      setSaveError('Favorit konnte nicht gespeichert werden.')
    } finally {
      saving.current.delete(id)
    }
  }

  function toggle(id: string) {
    if (ids && !saving.current.has(id)) void save(id, !ids.includes(id))
  }

  const loadError = state.status === 'error' ? `Favoriten konnten nicht geladen werden: ${state.error}` : null
  return { ids, error: saveError ?? loadError, toggle }
}
