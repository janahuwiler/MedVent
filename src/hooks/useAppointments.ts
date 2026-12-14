import { createContext, useContext, useState } from 'react'
import type { Appointment } from '../../shared/media.ts'
import { apiSend } from '../api/apiGet.ts'
import { useApi } from './useApi.ts'

// Geplante Kinobesuche laden, anlegen, löschen und sich ein- oder austragen
//
// Die Filme-Seite lädt sie einmal (useLoadAppointments) für den Zähler am Register
// und stellt sie über den Context dem Kino-Planer bereit (useAppointments).

const PATH = '/api/appointments'

export type NewAppointment = Omit<Appointment, 'id' | 'movieId' | 'movieTitle'> & { tmdbId: number }

type Appointments = {
  /** null, solange die Termine nicht geladen sind */
  appointments: Appointment[] | null
  /** Fehler beim Laden oder Speichern */
  error: string | null
  /** true, wenn gespeichert */
  add: (input: NewAppointment) => Promise<boolean>
  remove: (id: string) => Promise<void>
  /** sich selbst ein- oder austragen */
  join: (id: string, joined: boolean) => Promise<void>
}

export const AppointmentsContext = createContext<Appointments | null>(null)

export function useAppointments(): Appointments {
  const value = useContext(AppointmentsContext)
  if (!value) throw new Error('useAppointments braucht den AppointmentsContext (siehe MoviesPage)')
  return value
}

/** wie in der Datenbank: der nächste Termin zuerst */
const byDate = (a: Appointment, b: Appointment) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)

export function useLoadAppointments(): Appointments {
  const state = useApi<{ results: Appointment[] }>(PATH)
  const loaded = state.status === 'success' ? state.data.results : null
  // Termine nach einer Änderung, vorher gelten die geladenen
  const [changed, setChanged] = useState<Appointment[] | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const loadError = state.status === 'error' ? `Kinobesuche konnten nicht geladen werden: ${state.error}` : null

  async function add(input: NewAppointment) {
    setSaveError(null)
    try {
      const saved = await apiSend<Appointment>('POST', PATH, input)
      setChanged((current) => [...(current ?? loaded ?? []), saved].sort(byDate))
      return true
    } catch (err) {
      setSaveError(`Kinobesuch konnte nicht gespeichert werden: ${err instanceof Error ? err.message : 'unbekannter Fehler'}`)
      return false
    }
  }

  async function remove(id: string) {
    setSaveError(null)
    try {
      await apiSend('DELETE', `${PATH}?id=${encodeURIComponent(id)}`)
      setChanged((current) => (current ?? loaded ?? []).filter((a) => a.id !== id))
    } catch {
      setSaveError('Kinobesuch konnte nicht gelöscht werden.')
    }
  }

  async function join(id: string, joined: boolean) {
    setSaveError(null)
    try {
      const saved = await apiSend<Appointment>('PUT', PATH, { id, joined })
      setChanged((current) => (current ?? loaded ?? []).map((a) => (a.id === id ? saved : a)))
    } catch {
      setSaveError(joined ? 'Eintragen hat nicht geklappt.' : 'Austragen hat nicht geklappt.')
    }
  }

  return { appointments: changed ?? loaded, error: saveError ?? loadError, add, remove, join }
}
