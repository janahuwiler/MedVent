// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { tourDates } from '../events/tour.js'
import { SourceError } from '../http.js'
import type { TourDate } from '../../shared/media.js'
import { GET, RETRY_DELAY_MS } from './tour-radar.js'

vi.mock('../events/tour.js', () => ({ tourDates: vi.fn() }))

const call = (query: string) => GET(new Request(`https://medvent.test/api/tour-radar${query}`))
const date = { id: 'e1', date: '2026-12-07', venue: 'Hallenstadion' } as TourDate

describe('GET /api/tour-radar', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(tourDates).mockResolvedValue([date])
  })

  it('liefert die Konzerte pro Künstler in der angefragten Reihenfolge und speichert sie 24 h', async () => {
    const res = await call('?artist=Muse&artist=Tyler,%20The%20Creator')
    expect(await res.json()).toEqual({
      results: [
        { artist: 'Muse', dates: [date] },
        { artist: 'Tyler, The Creator', dates: [date] },
      ],
    })
    expect(tourDates).toHaveBeenCalledWith('Muse', undefined)
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=86400')
  })

  it('fragt Ticketmaster höchstens dreimal gleichzeitig an', async () => {
    let running = 0
    let most = 0
    vi.mocked(tourDates).mockImplementation(async () => {
      most = Math.max(most, ++running)
      await new Promise((resolve) => setTimeout(resolve, 5))
      running--
      return []
    })
    const res = await call(`?${Array.from({ length: 7 }, (_, i) => `artist=A${i}`).join('&')}`)
    expect(((await res.json()) as { results: unknown[] }).results).toHaveLength(7)
    expect(most).toBe(3)
  })

  it('versucht es einmal neu, wenn Ticketmaster wegen zu vieler Anfragen ablehnt', async () => {
    vi.useFakeTimers()
    vi.mocked(tourDates)
      .mockRejectedValueOnce(new SourceError('ticketmaster', 429, 'HTTP 429'))
      .mockResolvedValueOnce([date])
    const pending = call('?artist=Muse')
    await vi.advanceTimersByTimeAsync(RETRY_DELAY_MS)
    expect(await (await pending).json()).toEqual({ results: [{ artist: 'Muse', dates: [date] }] })
    expect(tourDates).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })

  it('liefert die übrigen Künstler, wenn einer nicht geladen werden kann, und speichert das nicht', async () => {
    vi.mocked(tourDates).mockImplementation(async (artist) => {
      if (artist === 'Muse') throw new SourceError('ticketmaster', 500, 'HTTP 500')
      return [date]
    })
    const res = await call('?artist=Muse&artist=Bastille')
    expect(await res.json()).toEqual({
      results: [
        { artist: 'Muse', dates: null },
        { artist: 'Bastille', dates: [date] },
      ],
    })
    expect(res.headers.get('Cache-Control')).toBe('no-store')
  })

  it.each([
    ['', /Künstler/],
    ['?artist=%20', /Künstler/],
    [`?artist=${'x'.repeat(101)}`, /länger als 100/],
    [`?${Array.from({ length: 21 }, () => 'artist=A').join('&')}`, /Höchstens 20/],
  ])('lehnt ungültige Angaben ab (%s)', async (query, message) => {
    const res = await call(query)
    expect(res.status).toBe(400)
    expect(((await res.json()) as { error: string }).error).toMatch(message)
    expect(tourDates).not.toHaveBeenCalled()
  })
})
