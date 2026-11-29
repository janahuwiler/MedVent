import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiGet, apiSend, queryString } from './apiGet.ts'

function stubFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('queryString', () => {
  it('kodiert Leerzeichen als %20 und ein echtes Plus als %2B', () => {
    expect(queryString([['artist', 'Dermot Kennedy'], ['artist', 'C+C Music Factory']])).toBe(
      'artist=Dermot%20Kennedy&artist=C%2BC%20Music%20Factory',
    )
  })
})

describe('apiGet', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('liefert das JSON einer erfolgreichen Antwort', async () => {
    const fetchMock = stubFetch(200, { results: [] })
    await expect(apiGet('/api/tmdb?q=x')).resolves.toEqual({ results: [] })
    expect(fetchMock).toHaveBeenCalledWith('/api/tmdb?q=x', { signal: undefined })
  })

  it('sendet Daten als JSON', async () => {
    const fetchMock = stubFetch(200, { ids: ['e1'] })
    await expect(apiSend('POST', '/api/event-favorites', { tmEventId: 'e1' })).resolves.toEqual({ ids: ['e1'] })
    expect(fetchMock).toHaveBeenCalledWith('/api/event-favorites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"tmEventId":"e1"}',
    })
  })

  it('übernimmt die Fehlermeldung der API', async () => {
    stubFetch(400, { error: 'Suchbegriff fehlt' })
    const err = await apiGet('/api/tmdb').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({ status: 400, message: 'Suchbegriff fehlt' })
  })

  it('meldet einen Fehler auch ohne lesbare Antwort', async () => {
    stubFetch(500, 'kein JSON')
    await expect(apiGet('/api/tmdb?q=x')).rejects.toMatchObject({
      status: 500,
      message: 'Anfrage fehlgeschlagen (500)',
    })
  })

  it('meldet einen Fehler, wenn statt JSON eine HTML-Seite kommt', async () => {
    // so antwortet Vite bei «npm run dev», weil dort keine API läuft
    stubFetch(200, '<!doctype html><html></html>')
    await expect(apiGet('/api/tmdb?list=trending')).rejects.toMatchObject({
      status: 200,
      message: expect.stringContaining('vercel dev'),
    })
  })
})
