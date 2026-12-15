import { createContext, useContext, useState } from 'react'
import type { EventPlan } from '../../shared/media.ts'
import { apiSend } from '../api/apiGet.ts'
import { useApi } from './useApi.ts'

// Geplante Events laden, planen, löschen und sich ein- oder austragen
//
// Die Events-Seite lädt sie einmal (useLoadEventPlans) für den Zähler am Register
// und stellt sie über den Context bereit (useEventPlans).

const PATH = '/api/event-plans'

type EventPlans = {
  /** null, solange die Pläne nicht geladen sind */
  plans: EventPlan[] | null
  /** Fehler beim Laden oder Speichern */
  error: string | null
  isPlanned: (tmEventId: string) => boolean
  /** Event planen; ist es schon geplant, kommt man mit */
  plan: (tmEventId: string) => Promise<void>
  /** sich selbst ein- oder austragen */
  join: (tmEventId: string, joined: boolean) => Promise<void>
  remove: (tmEventId: string) => Promise<void>
}

export const EventPlansContext = createContext<EventPlans | null>(null)

export function useEventPlans(): EventPlans {
  const value = useContext(EventPlansContext)
  if (!value) throw new Error('useEventPlans braucht den EventPlansContext (siehe EventsPage)')
  return value
}

/** wie in der Datenbank: das nächste Event zuerst */
const byDate = (a: EventPlan, b: EventPlan) =>
  `${a.event.date} ${a.event.time ?? ''}`.localeCompare(`${b.event.date} ${b.event.time ?? ''}`)

export function useLoadEventPlans(): EventPlans {
  const state = useApi<{ results: EventPlan[] }>(PATH)
  const loaded = state.status === 'success' ? state.data.results : null
  // Pläne nach einer Änderung, vorher gelten die geladenen
  const [changed, setChanged] = useState<EventPlan[] | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const plans = changed ?? loaded
  const loadError = state.status === 'error' ? `Geplante Events konnten nicht geladen werden: ${state.error}` : null

  /** gespeicherten Plan übernehmen (neu oder geändert) */
  const replace = (saved: EventPlan) =>
    setChanged((current) => [...(current ?? loaded ?? []).filter((p) => p.id !== saved.id), saved].sort(byDate))

  async function plan(tmEventId: string) {
    setSaveError(null)
    try {
      replace(await apiSend<EventPlan>('POST', PATH, { tmEventId }))
    } catch {
      setSaveError('Event konnte nicht geplant werden.')
    }
  }

  async function join(tmEventId: string, joined: boolean) {
    setSaveError(null)
    try {
      replace(await apiSend<EventPlan>('PUT', PATH, { tmEventId, joined }))
    } catch {
      setSaveError(joined ? 'Eintragen hat nicht geklappt.' : 'Austragen hat nicht geklappt.')
    }
  }

  async function remove(tmEventId: string) {
    setSaveError(null)
    try {
      await apiSend('DELETE', `${PATH}?tmEventId=${encodeURIComponent(tmEventId)}`)
      setChanged((current) => (current ?? loaded ?? []).filter((p) => p.id !== tmEventId))
    } catch {
      setSaveError('Geplantes Event konnte nicht gelöscht werden.')
    }
  }

  const isPlanned = (tmEventId: string) => plans?.some((p) => p.id === tmEventId) ?? false

  return { plans, error: saveError ?? loadError, isPlanned, plan, join, remove }
}
