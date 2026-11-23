// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { searchAll } from '../lib/search.js'
import { GET } from './search.js'

// AREAS und AREA_NAMES bleiben echt, nur die eigentliche Suche wird ersetzt
vi.mock('../lib/search.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/search.js')>()),
  searchAll: vi.fn(),
}))

const hit = { kind: 'movie', source: 'tmdb', id: '1', title: 'Film', subtitle: '2024', imageUrl: null } as const
const call = (query: string) => GET(new Request(`https://medvent.test/api/search${query}`))
const areasOfLastCall = () => vi.mocked(searchAll).mock.calls.at(-1)![1]!.map((a) => a.name)

describe('GET /api/search', () => {
  beforeEach(() => vi.clearAllMocks())

  it('sucht in allen Bereichen und speichert vollständige Antworten 24 h im CDN', async () => {
    vi.mocked(searchAll).mockResolvedValue({ results: [hit], failed: [] })
    const res = await call('?q=%20dune%20')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ results: [hit], failed: [] })
    expect(vi.mocked(searchAll).mock.calls[0][0]).toBe('dune')
    expect(areasOfLastCall()).toEqual(['movies', 'events', 'music'])
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=86400')
  })

  it('fragt nur die gewählten Bereiche ab', async () => {
    vi.mocked(searchAll).mockResolvedValue({ results: [], failed: [] })
    await call('?q=dune&areas=music,%20movies')
    expect(areasOfLastCall()).toEqual(['movies', 'music'])
  })

  it('liefert bei einer ausgefallenen Quelle die übrigen Treffer, aber ohne Caching', async () => {
    vi.mocked(searchAll).mockResolvedValue({ results: [hit], failed: ['spotify'] })
    const res = await call('?q=dune')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ results: [hit], failed: ['spotify'] })
    expect(res.headers.get('Cache-Control')).toBe('no-store')
  })

  it('antwortet mit 502, wenn alle gewählten Quellen ausfallen', async () => {
    vi.mocked(searchAll).mockResolvedValue({ results: [], failed: ['tmdb'] })
    const res = await call('?q=dune&areas=movies')
    expect(res.status).toBe(502)
    expect(await res.json()).toMatchObject({ error: 'Datenquellen nicht erreichbar', failed: ['tmdb'] })
  })

  it.each([
    ['', /Suchbegriff fehlt/],
    ['?q=%20', /Suchbegriff fehlt/],
    [`?q=${'x'.repeat(101)}`, /länger/],
    ['?q=dune&areas=books', /Unbekannter Bereich: books/],
    ['?q=dune&areas=', /Unbekannter Bereich/],
  ])('lehnt ungültige Parameter ab (%s)', async (query, message) => {
    const res = await call(query)
    expect(res.status).toBe(400)
    const body = (await res.json()) as { error: string }
    expect(body.error).toMatch(message)
    expect(searchAll).not.toHaveBeenCalled()
  })
})
