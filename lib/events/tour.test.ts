// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TmRawEvent } from './ticketmaster.js'
import { isByArtist, normalizeTourDate, tourDates, uniqueDates } from './tour.js'

const raw = (id: string, artist: string, date = '2026-12-07', venue = 'Hallenstadion'): TmRawEvent => ({
  id,
  name: `${artist} Live`,
  url: `https://tickets/${id}`,
  dates: { start: { localDate: date, localTime: '20:00:00' }, status: { code: 'onsale' } },
  _embedded: {
    venues: [{ name: venue, city: { name: 'Zürich' }, country: { countryCode: 'CH' } }],
    attractions: [{ name: artist }],
  },
})

describe('Mapping', () => {
  it('erkennt nur Konzerte des Künstlers selbst, ohne Tribute-Bands', () => {
    expect(isByArtist(raw('e1', 'Muse'), 'muse ')).toBe(true)
    expect(isByArtist(raw('e2', 'Symmetry - Tribute to Muse'), 'Muse')).toBe(false)
    expect(isByArtist({ id: 'e3', name: 'Muse' }, 'Muse')).toBe(false)
  })

  it('übersetzt ein Konzert und füllt fehlende Angaben', () => {
    expect(normalizeTourDate(raw('e1', 'Muse'))).toEqual({
      id: 'e1',
      date: '2026-12-07',
      time: '20:00:00',
      city: 'Zürich',
      country: 'CH',
      venue: 'Hallenstadion',
      online: false,
      ticketsAvailable: true,
      url: 'https://tickets/e1',
    })
    expect(normalizeTourDate({ id: 'e2', name: 'X' })).toMatchObject({
      date: '',
      time: null,
      city: '',
      country: '',
      venue: 'Unbekannter Ort',
      ticketsAvailable: false,
    })
  })

  it('zeigt dasselbe Konzert nur einmal, auch Premium-Pakete unter eigenem Ort', () => {
    const dates = [
      raw('e1', 'Muse'),
      raw('e2', 'Muse'),
      raw('e3', 'Muse', '2026-12-07', 'Hallenstadion Club'),
      raw('e4', 'Muse', '2026-12-08'),
    ].map(normalizeTourDate)
    expect(uniqueDates(dates).map((d) => d.id)).toEqual(['e1', 'e4'])
  })
})

describe('Abruf', () => {
  let calls: URL[] = []

  beforeEach(() => {
    calls = []
    vi.stubEnv('TICKETMASTER_API_KEY', 'tm-key')
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: URL) => {
        calls.push(url)
        const events = [raw('e1', 'Muse'), raw('e2', 'Tribute to Muse'), ...['a', 'b', 'c', 'd', 'e', 'f'].map((d, i) => raw(d, 'Muse', `2027-01-0${i + 1}`))]
        return Response.json({ _embedded: { events } })
      }),
    )
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('sucht weltweit nach Musik des Künstlers und liefert höchstens fünf Konzerte', async () => {
    const dates = await tourDates('Muse')
    expect(dates.map((d) => d.id)).toEqual(['e1', 'a', 'b', 'c', 'd'])
    expect(Object.fromEntries(calls[0].searchParams)).toMatchObject({ keyword: 'Muse', segmentId: 'KZFzniwnSyZfZ7v7nJ' })
    expect(calls[0].searchParams.has('countryCode')).toBe(false)
  })
})
