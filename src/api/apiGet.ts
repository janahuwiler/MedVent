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

/** GET-Anfrage an /api/…; liefert das JSON der Antwort oder wirft einen ApiError. */
export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, { signal })
  const body: unknown = await res.json().catch(() => null)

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
