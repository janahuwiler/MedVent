// Aufruf der eigenen Vercel Functions unter /api – die einzige Stelle im Frontend mit fetch

/** Fehlerantwort der API, z. B. 400 bei ungültiger Eingabe oder 502 bei gestörter Datenquelle */
export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

/**
 * Query-String für /api/…: wie URLSearchParams, aber Leerzeichen als %20 statt +.
 * Nicht jeder Server liest + als Leerzeichen (vercel dev reicht es unverändert weiter), %20 schon.
 * Ein echtes + kodiert URLSearchParams als %2B, darum steht jedes verbleibende + für ein Leerzeichen.
 */
export function queryString(params: URLSearchParams | [string, string][]): string {
  return new URLSearchParams(params).toString().replaceAll('+', '%20')
}

/** GET-Anfrage an /api/…; liefert das JSON der Antwort oder wirft einen ApiError. */
export function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  return request<T>(path, { signal })
}

/** Daten an /api/… senden oder löschen; liefert das JSON der Antwort oder wirft einen ApiError. */
export function apiSend<T>(method: 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  return request<T>(path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

/**
 * Wird ausgelöst, wenn die API eine Anfrage mangels Anmeldung ablehnt (HTTP 401), z. B. weil die
 * Sitzung abgelaufen ist. Die Anmeldung (SessionGate) lädt dann den Stand neu und zeigt das Login.
 * Nicht bei /api/session selbst: Dort bedeutet 401 «falsches Passwort oder falscher PIN».
 */
export const UNAUTHORIZED_EVENT = 'medvent:unauthorized'

async function request<T>(path: string, init: RequestInit): Promise<T> {
  const res = await fetch(path, init)
  const body: unknown = await res.json().catch(() => null)

  if (res.status === 401 && !path.startsWith('/api/session')) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
  if (!res.ok) {
    const message =
      body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
        ? body.error
        : `Anfrage fehlgeschlagen (${res.status})`
    throw new ApiError(res.status, message)
  }
  // Kein JSON trotz Erfolg: Die Anfrage hat die API nicht erreicht. Typisch bei «npm run dev»,
  // dort liefert Vite für /api/… die index.html, weil die Functions nur mit «vercel dev» laufen.
  if (body === null) {
    throw new ApiError(res.status, 'Ungültige Antwort vom Server – läuft die API? (lokal mit «vercel dev» starten)')
  }
  return body as T
}
