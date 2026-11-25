import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TmEvent } from '../../../shared/media.ts'
import { pageHeading, renderApp } from '../../testing/testHelpers.tsx'

const BASTILLE: TmEvent = {
  id: 'Z698xZ2qZa7Ak',
  title: 'Bastille',
  date: '2026-12-13',
  time: '20:00:00',
  city: 'Zürich',
  venue: 'Hallenstadion',
  address: 'Wallisellenstrasse 45, 8050 Zürich',
  genre: 'Rock',
  ticketsAvailable: true,
  url: 'https://www.ticketmaster.ch/event/123',
  imageUrl: null,
  description: '',
}
const SOLD_OUT: TmEvent = { ...BASTILLE, id: 'Z2', title: 'Ausverkauftes Konzert', ticketsAvailable: false }

/** Antwort von Ticketmaster; Favoriten gibt es in diesen Tests keine */
function stubFetch(status: number, body: unknown) {
  const fetchMock = vi.fn(async (path: string) =>
    path === '/api/event-favorites' ? Response.json({ results: [] }) : Response.json(body, { status }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const tabs = () => screen.getByRole('navigation', { name: 'Register Konzerte & Veranstaltungen' })

describe('Bereich Events', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('zeigt die Register und öffnet zuerst die Veranstaltungen', () => {
    stubFetch(200, { results: [] })
    renderApp('/events')
    expect(pageHeading().textContent).toBe('Konzerte & Veranstaltungen')
    for (const name of ['Veranstaltungen', 'Favoriten', 'Tour-Radar']) {
      expect(within(tabs()).getByRole('link', { name })).toBeDefined()
    }
    expect(within(tabs()).getByRole('link', { name: 'Veranstaltungen' }).getAttribute('aria-current')).toBe('page')
  })

  it('wechselt per Klick das Register', () => {
    stubFetch(200, { results: [] })
    renderApp('/events')
    fireEvent.click(within(tabs()).getByRole('link', { name: 'Tour-Radar' }))
    expect(screen.getByText(/Konzerte eurer Lieblingskünstler/)).toBeDefined()
  })

  describe('Register Veranstaltungen', () => {
    it('zeigt ohne Suchbegriff die nächsten Events mit Datum, Ort und Ticketlink', async () => {
      const fetchMock = stubFetch(200, { results: [BASTILLE, SOLD_OUT] })
      renderApp('/events')

      expect(await screen.findByRole('heading', { name: 'Bastille' })).toBeDefined()
      expect(screen.getByText('Die nächsten 2 Veranstaltungen')).toBeDefined()
      expect(screen.getAllByText('So., 13. Dez. 2026 · 20:00')).toHaveLength(2)
      expect(screen.getAllByText('Zürich · Hallenstadion')).toHaveLength(2)
      expect(screen.getByRole('link', { name: /Tickets kaufen für Bastille/ }).getAttribute('href')).toBe(BASTILLE.url)
      expect(screen.getByText('Zurzeit keine Tickets')).toBeDefined()
      expect(fetchMock).toHaveBeenCalledWith('/api/ticketmaster', expect.anything())
    })

    it('sucht erst, wenn kurz nicht mehr getippt wird', async () => {
      const fetchMock = stubFetch(200, { results: [BASTILLE] })
      renderApp('/events')
      fireEvent.change(screen.getByRole('searchbox', { name: 'Künstler, Orte oder Veranstaltungen suchen' }), {
        target: { value: 'bastille' },
      })
      expect(fetchMock).not.toHaveBeenCalledWith('/api/ticketmaster?q=bastille', expect.anything())
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/ticketmaster?q=bastille', expect.anything()))
      expect(await screen.findByText('1 Veranstaltung für «bastille»')).toBeDefined()
    })

    it('filtert nach Stadt und Kategorie und setzt die Filter zurück', async () => {
      const fetchMock = stubFetch(200, { results: [BASTILLE] })
      renderApp('/events?q=bastille')
      fireEvent.change(screen.getByRole('combobox', { name: 'Stadt' }), { target: { value: 'Genève' } })
      fireEvent.change(screen.getByRole('combobox', { name: 'Kategorie' }), { target: { value: 'music' } })
      expect(screen.getByRole('button', { name: 'Filter (2)' })).toBeDefined()
      await vi.waitFor(() =>
        expect(fetchMock).toHaveBeenLastCalledWith(
          '/api/ticketmaster?q=bastille&city=Gen%C3%A8ve&category=music',
          expect.anything(),
        ),
      )

      // der Suchbegriff bleibt erhalten
      fireEvent.click(screen.getByRole('button', { name: 'Filter zurücksetzen' }))
      await vi.waitFor(() =>
        expect(fetchMock).toHaveBeenLastCalledWith('/api/ticketmaster?q=bastille', expect.anything()),
      )
      expect((screen.getByRole('combobox', { name: 'Stadt' }) as HTMLSelectElement).value).toBe('')
    })

    it('übernimmt Filter aus der Adresse', async () => {
      const fetchMock = stubFetch(200, { results: [] })
      renderApp('/events?zeitraum=eigener&von=2026-12-01&bis=2026-12-24&stadt=Basel')
      expect((screen.getByLabelText('von') as HTMLInputElement).value).toBe('2026-12-01')
      await vi.waitFor(() =>
        expect(fetchMock).toHaveBeenCalledWith(
          '/api/ticketmaster?city=Basel&from=2026-12-01&to=2026-12-24',
          expect.anything(),
        ),
      )
    })

    it('meldet einen verkehrten Zeitraum, ohne etwas abzufragen', () => {
      const fetchMock = stubFetch(200, { results: [] })
      renderApp('/events?zeitraum=eigener&von=2026-12-24&bis=2026-12-01')
      expect(screen.getByRole('alert').textContent).toContain('«von» muss vor')
      expect(fetchMock.mock.calls.every(([path]) => path === '/api/event-favorites')).toBe(true)
    })

    it('klappt die Filter auf dem Smartphone per Button auf', () => {
      stubFetch(200, { results: [] })
      renderApp('/events')
      const button = screen.getByRole('button', { name: 'Filter' })
      expect(button.getAttribute('aria-expanded')).toBe('false')
      fireEvent.click(button)
      expect(button.getAttribute('aria-expanded')).toBe('true')
    })

    it('meldet, wenn nichts gefunden wurde', async () => {
      stubFetch(200, { results: [] })
      renderApp('/events')
      expect(await screen.findByText('Keine Veranstaltungen gefunden.')).toBeDefined()
    })

    it('zeigt die Fehlermeldung, wenn Ticketmaster nicht erreichbar ist', async () => {
      stubFetch(502, { error: 'Datenquelle nicht erreichbar', source: 'ticketmaster' })
      renderApp('/events')
      expect((await screen.findByRole('alert')).textContent).toContain('Datenquelle nicht erreichbar')
    })
  })
})
