import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiGet } from './apiGet.ts'

function stubFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('apiGet', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('liefert das JSON einer erfolgreichen Antwort', async () => {
    const fetchMock = stubFetch(200, { results: [] })
    await expect(apiGet('/api/search?q=x')).resolves.toEqual({ results: [] })
    expect(fetchMock).toHaveBeenCalledWith('/api/search?q=x', { signal: undefined })
  })

  it('übernimmt die Fehlermeldung der API', async () => {
    stubFetch(400, { error: 'Suchbegriff fehlt' })
    const err = await apiGet('/api/search').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({ status: 400, message: 'Suchbegriff fehlt' })
  })

  it('meldet einen Fehler auch ohne lesbare Antwort', async () => {
    stubFetch(500, 'kein JSON')
    await expect(apiGet('/api/search?q=x')).rejects.toMatchObject({
      status: 500,
      message: 'Anfrage fehlgeschlagen (500)',
    })
  })
})
