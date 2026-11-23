import { useEffect, useState } from 'react'
import { ApiError, apiGet } from '../api/apiGet.ts'

// Lädt Daten von /api/… und liefert den aktuellen Zustand (Laden, Fehler, nicht gefunden, Daten)
//
// Ändert sich die Adresse, wird die laufende Anfrage abgebrochen – so überschreibt eine
// langsame alte Antwort nie die Daten der neuen Anfrage. Mit path = null wird nichts geladen.

export type ApiState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'not-found' }
  | { status: 'error'; error: string }

/** Letzte abgeschlossene Anfrage, gemerkt mit ihrer Adresse */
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
        const state: ApiState<T> =
          err instanceof ApiError && err.status === 404
            ? { status: 'not-found' }
            : { status: 'error', error: err instanceof Error ? err.message : 'Laden fehlgeschlagen' }
        setFinished({ path, state })
      })

    return () => controller.abort()
  }, [path])

  if (!path) return { status: 'idle' }
  // Gehört die letzte Antwort nicht zur aktuellen Adresse, läuft die Anfrage noch
  if (finished?.path !== path) return { status: 'loading' }
  return finished.state
}
