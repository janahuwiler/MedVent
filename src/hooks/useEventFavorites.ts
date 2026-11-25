import { useState } from 'react'
import type { TmEvent } from '../../shared/media.ts'
import { apiSend } from '../api/apiGet.ts'
import { useApi } from './useApi.ts'

// Favorisierte Events laden und ändern

const PATH = '/api/event-favorites'

export function useEventFavorites() {
  const state = useApi<{ results: TmEvent[] }>(PATH)
  const loaded = state.status === 'success' ? state.data.results : null
  // Liste nach einer Änderung, vorher gilt die geladene
  const [changed, setChanged] = useState<TmEvent[] | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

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

      setChanged((current) => {
        const others = (current ?? loaded ?? []).filter((event) => event.id !== id)
        return added ? [...others, added] : others
      })
    } catch {
      setSaveError('Favorit konnte nicht gespeichert werden.')
    }
  }

  return { events, error: saveError ?? loadError, isFavorite, toggle }
}
