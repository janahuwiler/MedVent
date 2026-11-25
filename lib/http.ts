import type { MediaSource } from '../shared/media.js'

// Gemeinsame HTTP-Hilfen für alle Adapter und Endpunkte:
//  - fetchJson: Aufruf einer externen API mit Timeout und einheitlichem Fehler (SourceError)
//  - ok / badRequest / notFound / errorResponse: einheitliche Antworten der Functions

/** Fehler einer externen Datenquelle. Enthält nie API-Schlüssel oder URLs mit Schlüssel. */
export class SourceError extends Error {
  readonly source: MediaSource
  /** HTTP-Status der Quelle, null wenn keine Antwort kam (Timeout, Netzwerk) */
  readonly status: number | null

  constructor(source: MediaSource, status: number | null, message: string) {
    super(message)
    this.name = 'SourceError'
    this.source = source
    this.status = status
  }
}

/** Nach dieser Zeit gilt eine Quelle als nicht erreichbar (Suche ≤ 2 s ist das Ziel). */
export const TIMEOUT_MS = 8000

export async function fetchJson<T>(source: MediaSource, url: URL, init: RequestInit = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch (err) {
    const reason = err instanceof Error && err.name === 'TimeoutError' ? 'Zeitüberschreitung' : 'keine Antwort'
    throw new SourceError(source, null, `${source}: ${reason}`)
  }
  if (!res.ok) throw new SourceError(source, res.status, `${source}: HTTP ${res.status}`)
  return (await res.json()) as T
}

// ---------------------------------------------------------------------------
// Antworten der Functions
// ---------------------------------------------------------------------------

export const ONE_DAY = 24 * 60 * 60

/**
 * Erfolgreiche Antwort. Mit maxAgeSeconds speichert das Vercel-CDN die Antwort pro URL zwischen
 * gleiche Anfragen erreichen die externe API dann höchstens einmal pro Zeitraum.
 */
export function ok(data: unknown, maxAgeSeconds = 0): Response {
  const cacheControl =
    maxAgeSeconds > 0 ? `public, s-maxage=${maxAgeSeconds}, stale-while-revalidate=${maxAgeSeconds}` : 'no-store'
  return Response.json(data, { headers: { 'Cache-Control': cacheControl } })
}

export function badRequest(message: string): Response {
  return Response.json({ error: message }, { status: 400 })
}

export function notFound(message = 'Nicht gefunden'): Response {
  return Response.json({ error: message }, { status: 404 })
}

/** Fehler der Datenbank: Details (z. B. Connection String) bleiben im Server-Log. */
export function dbErrorResponse(err: unknown): Response {
  console.error(err)
  return Response.json({ error: 'Datenbank nicht erreichbar' }, { status: 503 })
}

/**
 * Fehler in eine Antwort übersetzen: Die betroffene Quelle wird genannt, Details bleiben
 * im Server-Log. 404 der Quelle → 404, sonst 502 (Quelle gestört) bzw. 500 (eigener Fehler).
 */
export function errorResponse(err: unknown): Response {
  console.error(err)
  if (err instanceof SourceError) {
    if (err.status === 404) return notFound()
    return Response.json({ error: 'Datenquelle nicht erreichbar', source: err.source }, { status: 502 })
  }
  return Response.json({ error: 'Interner Fehler' }, { status: 500 })
}
