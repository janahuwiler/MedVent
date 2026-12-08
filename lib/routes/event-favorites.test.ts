// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { currentMemberId } from '../auth/currentMember.js'
import { addFavorite, listFavorites, removeFavorite } from '../events/favorites.js'
import { getEvent } from '../events/ticketmaster.js'
import { SourceError } from '../http.js'
import type { TmEvent } from '../../shared/media.js'
import { DELETE, GET, POST } from './event-favorites.js'

vi.mock('../activities/activities.js', () => ({ logActivity: vi.fn() }))
vi.mock('../auth/currentMember.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../auth/currentMember.js')>()),
  currentMemberId: vi.fn(),
}))
vi.mock('../events/favorites.js', () => ({ addFavorite: vi.fn(), listFavorites: vi.fn(), removeFavorite: vi.fn() }))
vi.mock('../events/ticketmaster.js', () => ({ getEvent: vi.fn() }))

const URL_BASE = 'https://medvent.test/api/event-favorites'
const post = (body: string) => POST(new Request(URL_BASE, { method: 'POST', body }))
const del = (query: string) => DELETE(new Request(URL_BASE + query, { method: 'DELETE' }))
const event = { id: 'e1', title: 'Konzert' } as TmEvent

describe('/api/event-favorites', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(currentMemberId).mockResolvedValue('m-anna')
    vi.mocked(listFavorites).mockResolvedValue([event])
    vi.mocked(getEvent).mockResolvedValue(event)
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('liefert die gespeicherten Events ohne Ticketmaster und speichert die Antwort nicht im CDN', async () => {
    const res = await GET(new Request(URL_BASE))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ results: [event] })
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    expect(getEvent).not.toHaveBeenCalled()
  })

  it('speichert ein Event mit den Daten von Ticketmaster, nicht mit jenen aus dem Browser', async () => {
    const res = await post('{"tmEventId":"e1","title":"Gefälscht","url":"javascript:alert(1)"}')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual(event)
    expect(getEvent).toHaveBeenCalledWith('e1')
    expect(addFavorite).toHaveBeenCalledWith('m-anna', event)
  })

  it('entfernt ein Event', async () => {
    const res = await del('?tmEventId=e1')
    expect(await res.json()).toEqual({ tmEventId: 'e1' })
    expect(removeFavorite).toHaveBeenCalledWith('m-anna', 'e1')
  })

  it.each(['kein json', 'null', '{}', '{"tmEventId":{"$ne":""}}', '{"tmEventId":"../x"}'])(
    'lehnt ungültige Eingaben beim Speichern ab (%s)',
    async (body) => {
      expect((await post(body)).status).toBe(400)
      expect(getEvent).not.toHaveBeenCalled()
      expect(addFavorite).not.toHaveBeenCalled()
    },
  )

  it.each(['', '?tmEventId=', '?tmEventId=a%20b'])('lehnt ungültige IDs beim Entfernen ab (%s)', async (query) => {
    expect((await del(query)).status).toBe(400)
    expect(removeFavorite).not.toHaveBeenCalled()
  })

  it('speichert nichts, wenn Ticketmaster das Event nicht kennt oder gestört ist', async () => {
    vi.mocked(getEvent).mockRejectedValue(new SourceError('ticketmaster', 404, 'HTTP 404'))
    expect((await post('{"tmEventId":"e1"}')).status).toBe(404)
    vi.mocked(getEvent).mockRejectedValue(new SourceError('ticketmaster', 500, 'HTTP 500'))
    expect((await post('{"tmEventId":"e1"}')).status).toBe(502)
    expect(addFavorite).not.toHaveBeenCalled()
  })

  it('verlangt ein gewähltes Profil', async () => {
    vi.mocked(currentMemberId).mockResolvedValue(null)
    for (const res of [await GET(new Request(URL_BASE)), await post('{"tmEventId":"e1"}'), await del('?tmEventId=e1')]) {
      expect(res.status).toBe(401)
    }
    expect(listFavorites).not.toHaveBeenCalled()
    expect(addFavorite).not.toHaveBeenCalled()
    expect(removeFavorite).not.toHaveBeenCalled()
  })

  it('meldet eine gestörte Datenbank mit 503 ohne Details', async () => {
    const failure = Object.assign(new Error('mongodb+srv://user:geheim@cluster'), { name: 'MongoServerSelectionError' })
    vi.mocked(listFavorites).mockRejectedValue(failure)
    vi.mocked(addFavorite).mockRejectedValue(failure)
    vi.mocked(removeFavorite).mockRejectedValue(failure)
    for (const res of [await GET(new Request(URL_BASE)), await post('{"tmEventId":"e1"}'), await del('?tmEventId=e1')]) {
      expect(res.status).toBe(503)
      expect(await res.json()).toEqual({ error: 'Datenbank nicht erreichbar' })
    }
  })
})
