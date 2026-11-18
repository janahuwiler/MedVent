// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { normalizeEvent, type TmRawEvent } from './ticketmaster.js'

describe('normalizeEvent', () => {
  it('mappt ein vollständiges Event', () => {
    const raw: TmRawEvent = {
      id: 'e1',
      name: 'Massive Attack',
      url: 'https://tickets/e1',
      dates: { start: { localDate: '2026-09-12', localTime: '20:00:00' }, status: { code: 'onsale' } },
      classifications: [{ genre: { name: 'Rock' } }],
      _embedded: { venues: [{ name: 'Hallenstadion', city: { name: 'Zürich' } }] },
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
