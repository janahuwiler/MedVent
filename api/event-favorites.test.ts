// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addFavorite, listFavoriteIds, removeFavorite } from '../lib/events/favorites.js'
import { DELETE, GET, POST } from './event-favorites.js'

vi.mock('../lib/events/favorites.js', () => ({ addFavorite: vi.fn(), listFavoriteIds: vi.fn(), removeFavorite: vi.fn() }))

const URL_BASE = 'https://medvent.test/api/event-favorites'
const post = (body: string) => POST(new Request(URL_BASE, { method: 'POST', body }))
const del = (query: string) => DELETE(new Request(URL_BASE + query, { method: 'DELETE' }))

describe('/api/event-favorites', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(listFavoriteIds).mockResolvedValue(['e1'])
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('liefert die gemerkten IDs und speichert die Antwort nicht im CDN', async () => {
    const res = await GET()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ids: ['e1'] })
    expect(res.headers.get('Cache-Control')).toBe('no-store')
  })

  it('merkt ein Event', async () => {
    const res = await post('{"tmEventId":"e1"}')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ids: ['e1'] })
    expect(addFavorite).toHaveBeenCalledWith('e1')
  })

  it('entfernt ein Event', async () => {
    vi.mocked(listFavoriteIds).mockResolvedValue([])
    const res = await del('?tmEventId=e1')
    expect(await res.json()).toEqual({ ids: [] })
    expect(removeFavorite).toHaveBeenCalledWith('e1')
  })

  it.each(['kein json', 'null', '{}', '{"tmEventId":{"$ne":""}}', '{"tmEventId":"../x"}'])(
    'lehnt ungültige Eingaben beim Merken ab (%s)',
    async (body) => {
      expect((await post(body)).status).toBe(400)
      expect(addFavorite).not.toHaveBeenCalled()
    },
  )

  it.each(['', '?tmEventId=', '?tmEventId=a%20b'])('lehnt ungültige IDs beim Entfernen ab (%s)', async (query) => {
    expect((await del(query)).status).toBe(400)
    expect(removeFavorite).not.toHaveBeenCalled()
  })

  it('meldet eine gestörte Datenbank mit 503 ohne Details', async () => {
    const failure = new Error('mongodb+srv://user:geheim@cluster')
    vi.mocked(listFavoriteIds).mockRejectedValue(failure)
    vi.mocked(addFavorite).mockRejectedValue(failure)
    vi.mocked(removeFavorite).mockRejectedValue(failure)
    for (const res of [await GET(), await post('{"tmEventId":"e1"}'), await del('?tmEventId=e1')]) {
      expect(res.status).toBe(503)
      expect(await res.json()).toEqual({ error: 'Datenbank nicht erreichbar' })
    }
  })
})
