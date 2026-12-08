import { useEffect, useState } from 'react'
import { apiGet } from '../api/apiGet.ts'

// Lädt Daten von /api/… und liefert den aktuellen Zustand (Laden, Fehler, Daten)
//
// Ändert sich die Adresse, wird die laufende Anfrage abgebrochen – so überschreibt eine
// langsame alte Antwort nie die Daten der neuen Anfrage. Mit path = null wird nichts geladen.

export type ApiState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; error: string }

/** Letzte abgeschlossene Anfrage, als Favorit gespeichert mit ihrer Adresse */
type Finished<T> = { path: string; state: ApiState<T> }

export function useApi<T>(path: string | null): ApiState<T> {
  const [finished, setFinished] = useState<Finished<T> | null>(null)

  useEffect(() => {
    if (!path) return
    const controller = new AbortController()

    apiGet<T>(path, controller.signal)
      .then((data) => setFinished({ path, state: { status: 'success', data } }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        const error = err instanceof Error ? err.message : 'Laden fehlgeschlagen'
        setFinished({ path, state: { status: 'error', error } })
      })

    return () => controller.abort()
  }, [path])

  if (!path) return { status: 'idle' }
  // Gehört die letzte Antwort nicht zur aktuellen Adresse, läuft die Anfrage noch
  if (finished?.path !== path) return { status: 'loading' }
  return finished.state
}
