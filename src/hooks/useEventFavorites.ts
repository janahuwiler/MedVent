import { useEffect, useState } from 'react'
import type { TmEvent } from '../../shared/media.ts'
import { apiSend } from '../api/apiGet.ts'
import { useApi } from './useApi.ts'

// Favorisierte Events laden und ändern
// Eine Änderung wird allen Stellen gemeldet, die Favoriten anzeigen (z. B. dem Zähler am Register).

const PATH = '/api/event-favorites'
const CHANGE_EVENT = 'event-favorites-change'

/** added = gemerktes Event, null = entfernt */
type Change = { id: string; added: TmEvent | null }

export function useEventFavorites() {
  const state = useApi<{ results: TmEvent[] }>(PATH)
  const loaded = state.status === 'success' ? state.data.results : null
  // Liste nach einer Änderung, vorher gilt die geladene
  const [changed, setChanged] = useState<TmEvent[] | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    function applyChange(e: Event) {
      const { id, added } = (e as CustomEvent<Change>).detail
      setChanged((current) => {
        const events = current ?? loaded
        if (!events) return current
        const others = events.filter((event) => event.id !== id)
        return added ? [...others, added] : others
      })
    }
    window.addEventListener(CHANGE_EVENT, applyChange)
    return () => window.removeEventListener(CHANGE_EVENT, applyChange)
  }, [loaded])

  // null, solange die Favoriten nicht geladen sind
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

      window.dispatchEvent(new CustomEvent<Change>(CHANGE_EVENT, { detail: { id, added } }))
    } catch {
      setSaveError('Favorit konnte nicht gespeichert werden.')
    }
  }

  return { events, error: saveError ?? loadError, isFavorite, toggle }
}
