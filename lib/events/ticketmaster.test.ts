// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { formatAddress, getEvent, getEvents, normalizeEvent, pickImage, searchEvents, type TmRawEvent } from './ticketmaster.js'

// ---------------------------------------------------------------------------
// 1. Mapping
// ---------------------------------------------------------------------------

describe('normalizeEvent', () => {
  it('mappt ein vollständiges Event', () => {
    const raw: TmRawEvent = {
      id: 'e1',
      name: 'Massive Attack',
      url: 'https://tickets/e1',
      info: 'Einlass 19 Uhr',
      images: [{ url: 'https://img/16_9_640.jpg', ratio: '16_9', width: 640 }],
      dates: { start: { localDate: '2026-09-12', localTime: '20:00:00' }, status: { code: 'onsale' } },
      classifications: [{ genre: { name: 'Rock' } }],
      _embedded: {
        venues: [
          { name: 'Hallenstadion', city: { name: 'Zürich' }, postalCode: '8050', address: { line1: 'Wallisellenstrasse 45' } },
        ],
      },
    }

    expect(normalizeEvent(raw)).toEqual({
      id: 'e1',
      title: 'Massive Attack',
      date: '2026-09-12',
      time: '20:00:00',
      city: 'Zürich',
      venue: 'Hallenstadion',
      address: 'Wallisellenstrasse 45, 8050 Zürich',
      genre: 'Rock',
      ticketsAvailable: true,
      url: 'https://tickets/e1',
      imageUrl: 'https://img/16_9_640.jpg',
      description: 'Einlass 19 Uhr',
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
      address: '',
      genre: 'Sonstiges',
      ticketsAvailable: false,
      url: '',
      imageUrl: null,
      description: '',
    })
  })
})

describe('pickImage', () => {
  const img = (ratio: string, width: number) => ({ url: `${ratio}-${width}`, ratio, width })

  it('wählt das kleinste 16:9-Bild mit mindestens 640 px Breite', () => {
    expect(pickImage([img('3_2', 1024), img('16_9', 2048), img('16_9', 205), img('16_9', 1024), img('16_9', 640)])).toBe(
      '16_9-640',
    )
  })

  it('nimmt sonst das grösste 16:9-Bild oder irgendein Bild', () => {
    expect(pickImage([img('16_9', 100), img('16_9', 305)])).toBe('16_9-305')
    expect(pickImage([img('3_2', 640)])).toBe('3_2-640')
    expect(pickImage([])).toBeNull()
    expect(pickImage()).toBeNull()
  })
})

describe('formatAddress', () => {
  it('setzt Strasse, PLZ und Ort zusammen und lässt Leeres weg', () => {
    expect(formatAddress({ address: { line1: 'Pelikanplatz' }, postalCode: '8001', city: { name: 'Zürich' } })).toBe(
      'Pelikanplatz, 8001 Zürich',
    )
    expect(formatAddress({ city: { name: 'Bern' } })).toBe('Bern')
    expect(formatAddress(undefined)).toBe('')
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

  it('lädt mehrere Events mit einer Anfrage', async () => {
    fakeTicketmaster({ '/events.json': { _embedded: { events: [{ id: 'e2', name: 'Konzert' }] } } })
    expect(await getEvents(['e1', 'e2'])).toMatchObject([{ id: 'e2' }])
    expect(calls).toHaveLength(1)
    expect(calls[0].searchParams.get('id')).toBe('e1,e2')
  })

  it('lädt die Detailansicht und meldet unbekannte IDs als 404', async () => {
    fakeTicketmaster({ '/events/e1.json': { id: 'e1', name: 'Konzert' } })
    expect(await getEvent('e1')).toMatchObject({ id: 'e1', title: 'Konzert' })
    await expect(getEvent('gibtsnicht')).rejects.toMatchObject({ source: 'ticketmaster', status: 404 })
  })

  it('meldet einen fehlenden Schlüssel verständlich', async () => {
    vi.stubEnv('TICKETMASTER_API_KEY', '')
    await expect(searchEvents()).rejects.toThrow('TICKETMASTER_API_KEY fehlt')
  })
})
