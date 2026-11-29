import { describe, expect, it } from 'vitest'
import { countFilters, dateRange, type EventFilters, eventsApiPath, readFilters } from './eventFilters.ts'

const NONE: EventFilters = { period: '', from: '', to: '', city: '', category: '' }
const day = (iso: string) => new Date(`${iso}T12:00:00`)

describe('readFilters', () => {
  it('liest die Filter aus der Adresse', () => {
    const filters = readFilters(new URLSearchParams('zeitraum=wochenende&stadt=Genève&kategorie=music'))
    expect(filters).toEqual({ ...NONE, period: 'wochenende', city: 'Genève', category: 'music' })
    expect(countFilters(filters)).toBe(3)
  })

  it('ignoriert unbekannte Werte', () => {
    expect(readFilters(new URLSearchParams('zeitraum=gestern&stadt=Paris&kategorie=kino'))).toEqual(NONE)
  })

  it('beachtet von und bis nur beim eigenen Zeitraum', () => {
    expect(readFilters(new URLSearchParams('von=2026-12-01&bis=2026-12-24'))).toEqual(NONE)
    expect(readFilters(new URLSearchParams('zeitraum=eigener&von=2026-12-01&bis=2026-12-24'))).toMatchObject({
      from: '2026-12-01',
      to: '2026-12-24',
    })
  })
})

describe('dateRange', () => {
  it.each([
    ['Dienstag', '2026-11-24', '2026-11-28', '2026-11-29'],
    ['Freitag', '2026-11-27', '2026-11-28', '2026-11-29'],
    ['Samstag', '2026-11-28', '2026-11-28', '2026-11-29'],
    ['Sonntag', '2026-11-29', '2026-11-29', '2026-11-29'],
    ['Montag', '2026-11-30', '2026-12-05', '2026-12-06'],
  ])('bestimmt das Wochenende an einem %s', (_name, today, from, to) => {
    expect(dateRange({ ...NONE, period: 'wochenende' }, day(today))).toEqual({ from, to })
  })

  it('bestimmt heute und die nächsten 30 Tage, auch über den Jahreswechsel', () => {
    expect(dateRange({ ...NONE, period: 'heute' }, day('2026-12-15'))).toEqual({ from: '2026-12-15', to: '2026-12-15' })
    expect(dateRange({ ...NONE, period: '30-tage' }, day('2026-12-15'))).toEqual({
      from: '2026-12-15',
      to: '2027-01-14',
    })
  })
})

describe('eventsApiPath', () => {
  it('lässt leere Angaben weg', () => {
    expect(eventsApiPath('', NONE, day('2026-11-24'))).toBe('/api/ticketmaster')
  })

  it('kodiert Leerzeichen als %20', () => {
    expect(eventsApiPath('taylor swift', NONE, day('2026-11-24'))).toBe('/api/ticketmaster?q=taylor%20swift')
  })

  it('kombiniert Suchbegriff und alle Filter', () => {
    const path = eventsApiPath(
      'rock & pop',
      { ...NONE, period: 'heute', city: 'Zürich', category: 'music' },
      day('2026-11-24'),
    )
    expect(Object.fromEntries(new URL(path, 'https://medvent.test').searchParams)).toEqual({
      q: 'rock & pop',
      city: 'Zürich',
      from: '2026-11-24',
      to: '2026-11-24',
      category: 'music',
    })
  })
})
