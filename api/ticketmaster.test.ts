// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getEvent, getEvents, searchEvents } from '../lib/events/ticketmaster.js'
import { SourceError } from '../lib/http.js'
import { GET } from './ticketmaster.js'

vi.mock('../lib/events/ticketmaster.js', () => ({
  searchEvents: vi.fn(),
  getEvent: vi.fn(),
  getEvents: vi.fn(),
  MAX_IDS: 100,
}))

const event = {
  id: 'e1',
  title: 'Konzert',
  date: '2026-12-05',
  time: '20:00:00',
  city: 'Zürich',
  venue: 'Hallenstadion',
  address: '',
  genre: 'Pop',
  ticketsAvailable: true,
  url: '',
  imageUrl: null,
  description: '',
}
const call = (query: string) => GET(new Request(`https://medvent.test/api/ticketmaster${query}`))

describe('GET /api/ticketmaster', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('sucht nach Begriff, Stadt und Zeitraum und speichert die Antwort 24 h im CDN', async () => {
    vi.mocked(searchEvents).mockResolvedValue([event])
    const res = await call('?q=%20pop%20&city=Z%C3%BCrich&from=2026-12-01&to=2026-12-31&category=music')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ results: [event] })
    expect(searchEvents).toHaveBeenCalledWith({
      keyword: 'pop',
      city: 'Zürich',
      from: '2026-12-01',
      to: '2026-12-31',
      category: 'music',
    })
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=86400')
  })

  it('liefert ohne Angaben die kommenden Events', async () => {
    vi.mocked(searchEvents).mockResolvedValue([])
    expect((await call('')).status).toBe(200)
    expect(searchEvents).toHaveBeenCalledWith({})
  })

  it('liefert die Detailansicht', async () => {
    vi.mocked(getEvent).mockResolvedValue(event)
    expect(await (await call('?id=e1')).json()).toEqual(event)
    expect(getEvent).toHaveBeenCalledWith('e1')
  })

  it('liefert mehrere Events', async () => {
    vi.mocked(getEvents).mockResolvedValue([event])
    expect(await (await call('?ids=e1,e2')).json()).toEqual({ results: [event] })
    expect(getEvents).toHaveBeenCalledWith(['e1', 'e2'])
  })

  it.each([
    ['?id=../attractions', /Event-ID/],
    ['?id=', /Event-ID/],
    ['?ids=', /Event-ID/],
    ['?ids=e1,../x', /Event-ID/],
    [`?ids=${Array(101).fill('e').join(',')}`, /Höchstens 100/],
    [`?q=${'x'.repeat(101)}`, /Suchbegriff/],
    [`?city=${'x'.repeat(101)}`, /Stadt/],
    ['?from=01.12.2026', /from im Format/],
    ['?to=2026-02-30', /to im Format/],
    ['?from=2026-12-31&to=2026-12-01', /vor oder gleich/],
    ['?category=kino', /category muss/],
  ])('lehnt ungültige Parameter ab (%s)', async (query, message) => {
    const res = await call(query)
    expect(res.status).toBe(400)
    const body = (await res.json()) as { error: string }
    expect(body.error).toMatch(message)
    expect(searchEvents).not.toHaveBeenCalled()
    expect(getEvent).not.toHaveBeenCalled()
    expect(getEvents).not.toHaveBeenCalled()
  })

  it('meldet unbekannte Events mit 404 und eine gestörte Quelle mit 502', async () => {
    vi.mocked(getEvent).mockRejectedValue(new SourceError('ticketmaster', 404, 'ticketmaster: HTTP 404'))
    expect((await call('?id=gibtsnicht')).status).toBe(404)

    vi.mocked(searchEvents).mockRejectedValue(new SourceError('ticketmaster', 429, 'ticketmaster: HTTP 429'))
    const res = await call('?city=Bern')
    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ error: 'Datenquelle nicht erreichbar', source: 'ticketmaster' })
  })
})
