// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { errorResponse, fetchJson, ok, SourceError } from './http.js'

const url = new URL('https://api.example.com/test')

describe('fetchJson', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('liefert die JSON-Antwort', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ a: 1 })))
    await expect(fetchJson('tmdb', url)).resolves.toEqual({ a: 1 })
  })

  it('wirft einen SourceError mit Status bei einer Fehlerantwort', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('kaputt', { status: 401 })))
    await expect(fetchJson('spotify', url)).rejects.toMatchObject({ source: 'spotify', status: 401 })
  })

  it('wirft einen SourceError ohne Status, wenn keine Antwort kommt', async () => {
    const timeout = Object.assign(new Error('timeout'), { name: 'TimeoutError' })
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(timeout))
    await expect(fetchJson('ticketmaster', url)).rejects.toMatchObject({
      source: 'ticketmaster',
      status: null,
      message: 'ticketmaster: Zeitüberschreitung',
    })
  })
})

describe('Antworten', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))

  it('setzt Cache-Control nur, wenn eine Dauer angegeben ist', () => {
    expect(ok({}, 60).headers.get('Cache-Control')).toBe('public, s-maxage=60, stale-while-revalidate=60')
    expect(ok({}).headers.get('Cache-Control')).toBe('no-store')
  })

  it('meldet eine gestörte Quelle mit 502 und nennt die Quelle', async () => {
    const res = errorResponse(new SourceError('tmdb', 500, 'tmdb: HTTP 500'))
    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ error: 'Datenquelle nicht erreichbar', source: 'tmdb' })
  })

  it('reicht 404 der Quelle als 404 weiter', () => {
    expect(errorResponse(new SourceError('tmdb', 404, 'tmdb: HTTP 404')).status).toBe(404)
  })

  it('meldet eine gestörte Datenbank mit 503, ohne den Connection String preiszugeben', async () => {
    const failure = Object.assign(new Error('mongodb+srv://user:geheim@cluster'), { name: 'MongoServerSelectionError' })
    const res = errorResponse(failure)
    expect(res.status).toBe(503)
    expect(await res.json()).toEqual({ error: 'Datenbank nicht erreichbar' })
  })

  it('gibt bei eigenen Fehlern keine Details preis', async () => {
    const res = errorResponse(new Error('TMDB_API_KEY fehlt'))
    expect(res.status).toBe(500)
    expect(JSON.stringify(await res.json())).not.toContain('TMDB_API_KEY')
  })
})
