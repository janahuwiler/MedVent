// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getEvent, normalizeEvent, searchEvents, type TmRawEvent } from './ticketmaster.js'

// ---------------------------------------------------------------------------
// 1. Mapping
// ---------------------------------------------------------------------------

describe('normalizeEvent', () => {
  it('mappt ein vollständiges Event', () => {
    const raw: TmRawEvent = {
      id: 'e1',
      name: 'Massive Attack',
      url: 'https://tickets/e1',
      dates: { start: { localDate: '2026-09-12', localTime: '20:00:00' }, status: { code: 'onsale' } },
      classifications: [{ genre: { name: 'Rock' } }],
      _embedded: {
        venues: [{ name: 'Hallenstadion', city: { name: 'Zürich' } }],
      },
    }

    expect(normalizeEvent(raw)).toEqual({
      id: 'e1',
      title: 'Massive Attack',
      date: '2026-09-12',
      time: '20:00:00',
      city: 'Zürich',
      venue: 'Hallenstadion',
      genre: 'Rock',
      ticketsAvailable: true,
      url: 'https://tickets/e1',
    })
  })

  it("erkennt ticketsAvailable nur bei Status 'onsale'", () => {
    const raw: TmRawEvent = { id: 'e2', name: 'Ausverkauft', dates: { status: { code: 'offsale' } } }
    expect(normalizeEvent(raw).ticketsAvailable).toBe(false)
  })

  it('fällt auf Standardwerte zurück, wenn Felder fehlen', () => {
    expect(normalizeEvent({ id: 'e3', name: 'Minimal' })).toEqual({
      id: 'e3',
      title: 'Minimal',
      date: '',
      time: null,
      city: '',
      venue: 'Unbekannter Ort',
      genre: 'Sonstiges',
      ticketsAvailable: false,
      url: '',
    })
  })
})

// ---------------------------------------------------------------------------
// 2. Abruf (Discovery API simuliert, kein Netzwerk)
// ---------------------------------------------------------------------------

let calls: URL[] = []

function fakeTicketmaster(routes: Record<string, unknown>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: URL) => {
      calls.push(input)
      const body = routes[input.pathname.replace('/discovery/v2', '')]
      return body ? Response.json(body) : new Response('not found', { status: 404 })
    }),
  )
}

describe('Ticketmaster-Abruf', () => {
  beforeEach(() => {
    calls = []
    vi.stubEnv('TICKETMASTER_API_KEY', 'tm-key')
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('sucht in der Schweiz nach Stadt und Zeitraum, nach Datum sortiert', async () => {
    fakeTicketmaster({ '/events.json': { _embedded: { events: [{ id: 'e1', name: 'Konzert' }] } } })

    const result = await searchEvents({ keyword: 'rock', city: 'Zürich', from: '2026-12-01', to: '2026-12-31', category: 'music' })

    expect(result).toMatchObject([{ id: 'e1', title: 'Konzert' }])
    const p = calls[0].searchParams
    expect(Object.fromEntries(p)).toMatchObject({
      apikey: 'tm-key',
      countryCode: 'CH',
      keyword: 'rock',
      city: 'Zürich',
      startDateTime: '2026-12-01T00:00:00Z',
      endDateTime: '2026-12-31T23:59:59Z',
      segmentId: 'KZFzniwnSyZfZ7v7nJ',
      sort: 'date,asc',
    })
  })

  it('lässt fehlende Angaben weg und liefert ohne Treffer eine leere Liste', async () => {
    fakeTicketmaster({ '/events.json': { page: { totalElements: 0 } } })
    expect(await searchEvents()).toEqual([])
    for (const name of ['keyword', 'city', 'startDateTime', 'endDateTime', 'segmentId']) expect(calls[0].searchParams.has(name)).toBe(false)
  })

  it('lädt ein einzelnes Event und meldet unbekannte IDs als 404', async () => {
    fakeTicketmaster({ '/events/e1.json': { id: 'e1', name: 'Konzert' } })
    expect(await getEvent('e1')).toMatchObject({ id: 'e1', title: 'Konzert' })
    await expect(getEvent('gibtsnicht')).rejects.toMatchObject({ source: 'ticketmaster', status: 404 })
  })

  it('meldet einen fehlenden Schlüssel verständlich', async () => {
    vi.stubEnv('TICKETMASTER_API_KEY', '')
    await expect(searchEvents()).rejects.toThrow('TICKETMASTER_API_KEY fehlt')
  })
})
