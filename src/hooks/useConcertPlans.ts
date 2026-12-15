import { createContext, useContext, useState } from 'react'
import type { ConcertPlan } from '../../shared/media.ts'
import { apiSend } from '../api/apiGet.ts'
import { useApi } from './useApi.ts'

// Geplante Konzerte laden, planen, löschen und sich ein- oder austragen
//
// Die Events-Seite lädt sie einmal (useLoadConcertPlans) für den Zähler am Register
// und stellt sie über den Context bereit (useConcertPlans).

const PATH = '/api/concert-plans'

type ConcertPlans = {
  /** null, solange die Pläne nicht geladen sind */
  plans: ConcertPlan[] | null
  /** Fehler beim Laden oder Speichern */
  error: string | null
  isPlanned: (tmEventId: string) => boolean
  /** Konzert planen; ist es schon geplant, kommt man mit */
  plan: (tmEventId: string) => Promise<void>
  /** sich selbst ein- oder austragen */
  join: (tmEventId: string, joined: boolean) => Promise<void>
  remove: (tmEventId: string) => Promise<void>
}

export const ConcertPlansContext = createContext<ConcertPlans | null>(null)

export function useConcertPlans(): ConcertPlans {
  const value = useContext(ConcertPlansContext)
  if (!value) throw new Error('useConcertPlans braucht den ConcertPlansContext (siehe EventsPage)')
  return value
}

/** wie in der Datenbank: das nächste Konzert zuerst */
const byDate = (a: ConcertPlan, b: ConcertPlan) =>
  `${a.event.date} ${a.event.time ?? ''}`.localeCompare(`${b.event.date} ${b.event.time ?? ''}`)

export function useLoadConcertPlans(): ConcertPlans {
  const state = useApi<{ results: ConcertPlan[] }>(PATH)
  const loaded = state.status === 'success' ? state.data.results : null
  // Pläne nach einer Änderung, vorher gelten die geladenen
  const [changed, setChanged] = useState<ConcertPlan[] | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const plans = changed ?? loaded
  const loadError = state.status === 'error' ? `Geplante Konzerte konnten nicht geladen werden: ${state.error}` : null

  /** gespeicherten Plan übernehmen (neu oder geändert) */
  const replace = (saved: ConcertPlan) =>
    setChanged((current) => [...(current ?? loaded ?? []).filter((p) => p.id !== saved.id), saved].sort(byDate))

  async function plan(tmEventId: string) {
    setSaveError(null)
    try {
      replace(await apiSend<ConcertPlan>('POST', PATH, { tmEventId }))
    } catch {
      setSaveError('Konzert konnte nicht geplant werden.')
    }
  }

  async function join(tmEventId: string, joined: boolean) {
    setSaveError(null)
    try {
      replace(await apiSend<ConcertPlan>('PUT', PATH, { tmEventId, joined }))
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
      setSaveError('Geplantes Konzert konnte nicht gelöscht werden.')
    }
  }

  const isPlanned = (tmEventId: string) => plans?.some((p) => p.id === tmEventId) ?? false

  return { plans, error: saveError ?? loadError, isPlanned, plan, join, remove }
}
