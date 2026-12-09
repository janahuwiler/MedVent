import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TmEvent } from '../../../shared/media.ts'
import { renderApp } from '../../testing/testHelpers.tsx'

const event = (id: string, title: string): TmEvent => ({
  id,
  title,
  date: '2026-12-13',
  time: '20:00:00',
  city: 'Zürich',
  venue: 'Hallenstadion',
  genre: 'Rock',
  ticketsAvailable: false,
  url: 'https://www.ticketmaster.ch/event/1',
})
const BASTILLE = event('e1', 'Bastille')
const MUSE = event('e2', 'Muse')

/** Antwortet wie die Functions: gespeicherte Events aus der Datenbank, Suchtreffer von Ticketmaster */
function stubApi(favorites: TmEvent[], found: TmEvent[], { saveStatus = 200, loadStatus = 200 } = {}) {
  const fetchMock = vi.fn(async (path: string, init?: RequestInit) => {
    // Tour-Radar (lädt die Events-Seite für den Zähler am Register): ohne Spotify und Lieblingskünstler
    if (path === '/api/spotify-me') return Response.json({ connected: false })
    if (path === '/api/artist-favorites') return Response.json({ results: [] })
    if (!path.startsWith('/api/event-favorites')) return Response.json({ results: found })
    const status = init?.method ? saveStatus : loadStatus
    if (status !== 200) return Response.json({ error: 'Datenbank nicht erreichbar' }, { status })
    if (init?.method === 'POST') {
      const { tmEventId } = JSON.parse(String(init.body)) as { tmEventId: string }
      return Response.json(found.find((e) => e.id === tmEventId))
    }
    return Response.json(init?.method ? { tmEventId: 'x' } : { results: favorites })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Anfragen zu Events (Favoriten, Ticketmaster) – ohne die Abfragen des Tour-Radars */
const isEventPath = (path: string) => path.startsWith('/api/event-favorites') || path.startsWith('/api/ticketmaster')
const eventCalls = (fetchMock: ReturnType<typeof stubApi>) =>
  fetchMock.mock.calls.map(([path]) => path).filter(isEventPath)

const heartNow = (title: string) => screen.getByRole<HTMLButtonElement>('button', { name: `${title} als Favorit speichern` })
const pressed = (title: string) => heartNow(title).getAttribute('aria-pressed')

/** Herz, sobald die Favoriten geladen sind */
const heart = (title: string) =>
  waitFor(() => {
    const button = heartNow(title)
    expect(button.disabled).toBe(false)
    return button
  })

describe('Event-Favoriten', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  describe('in der Suche', () => {
    it('zeigt, welche Events gespeichert sind', async () => {
      stubApi([BASTILLE], [BASTILLE, MUSE])
      renderApp('/events')
      await heart('Bastille')
      expect(pressed('Bastille')).toBe('true')
      expect(pressed('Muse')).toBe('false')
    })

    it('zeigt das Herz schon während des Ladens, aber noch nicht klickbar', async () => {
      let finishLoading = () => {}
      const loaded = new Promise<void>((resolve) => (finishLoading = resolve))
      vi.stubGlobal(
        'fetch',
        vi.fn(async (path: string) => {
          if (path === '/api/spotify-me') return Response.json({ connected: false })
          if (path === '/api/artist-favorites') return Response.json({ results: [] })
          if (path === '/api/event-favorites') await loaded
          return Response.json({ results: [BASTILLE] })
        }),
      )
      renderApp('/events')
      await screen.findByRole('heading', { name: 'Bastille' })
      expect(heartNow('Bastille').disabled).toBe(true)

      finishLoading()
      await heart('Bastille')
      expect(pressed('Bastille')).toBe('true')
    })

    it('speichert mehrere Events kurz nacheinander und schickt dabei nur die IDs', async () => {
      const fetchMock = stubApi([], [BASTILLE, MUSE])
      renderApp('/events')
      fireEvent.click(await heart('Bastille'))
      fireEvent.click(await heart('Muse'))
      await waitFor(() => expect([pressed('Bastille'), pressed('Muse')]).toEqual(['true', 'true']))

      const bodies = fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST').map(([, init]) => init?.body)
      expect(bodies).toEqual(['{"tmEventId":"e1"}', '{"tmEventId":"e2"}'])
    })

    it('entfernt ein gespeichertes Event', async () => {
      const fetchMock = stubApi([BASTILLE], [BASTILLE])
      renderApp('/events')
      fireEvent.click(await heart('Bastille'))
      await waitFor(() => expect(pressed('Bastille')).toBe('false'))
      expect(fetchMock).toHaveBeenLastCalledWith(
        '/api/event-favorites?tmEventId=e1',
        expect.objectContaining({ method: 'DELETE' }),
      )
    })

    it('lässt das Herz unverändert, wenn das Speichern fehlschlägt', async () => {
      stubApi([], [BASTILLE], { saveStatus: 503 })
      renderApp('/events')
      fireEvent.click(await heart('Bastille'))
      expect((await screen.findByRole('alert')).textContent).toContain('nicht gespeichert')
      expect(pressed('Bastille')).toBe('false')
    })

    it('zeigt die Events auch ohne Datenbank, dann ohne Herz', async () => {
      stubApi([], [BASTILLE], { loadStatus: 503 })
      renderApp('/events')
      expect(await screen.findByRole('heading', { name: 'Bastille' })).toBeDefined()
      expect((await screen.findByRole('alert')).textContent).toContain('Datenbank nicht erreichbar')
      expect(screen.queryByRole('button', { name: /als Favorit speichern/ })).toBeNull()
    })
  })

  it('lädt die Favoriten einmal und zeigt beim Registerwechsel sofort den aktuellen Stand', async () => {
    const fetchMock = stubApi([MUSE], [{ ...BASTILLE, date: '2026-12-01' }])
    renderApp('/events')
    fireEvent.click(await heart('Bastille'))
    fireEvent.click(await screen.findByRole('link', { name: 'Favoriten 2' }))

    // ohne Warten: nichts wird nachgeladen; nach Datum sortiert
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Deine Event-Favoriten',
      'Bastille',
      'Muse',
    ])
    const loads = fetchMock.mock.calls.filter(([path, init]) => path === '/api/event-favorites' && !init?.method)
    expect(loads).toHaveLength(1)
  })

  describe('Zähler am Register', () => {
    const tab = (name: string) => screen.findByRole('link', { name })

    it('zeigt die Anzahl und zählt beim Speichern und Entfernen mit', async () => {
      stubApi([MUSE], [BASTILLE, MUSE])
      renderApp('/events')
      expect(await tab('Favoriten 1')).toBeDefined()
      fireEvent.click(await heart('Bastille'))
      expect(await tab('Favoriten 2')).toBeDefined()
      fireEvent.click(heartNow('Muse'))
      expect(await tab('Favoriten 1')).toBeDefined()
    })

    it('ist ohne Favoriten nicht sichtbar', async () => {
      stubApi([], [BASTILLE])
      renderApp('/events')
      await heart('Bastille')
      expect(await tab('Favoriten')).toBeDefined()
    })
  })

  describe('im Register Favoriten', () => {
    it('zeigt die gespeicherten Events aus der Datenbank, ohne Ticketmaster abzufragen', async () => {
      const fetchMock = stubApi([BASTILLE, MUSE], [])
      renderApp('/events/favoriten')
      expect(await screen.findByRole('heading', { name: 'Bastille' })).toBeDefined()
      expect(screen.getByRole('heading', { name: 'Muse' })).toBeDefined()
      expect(screen.getByText('2 gespeichert')).toBeDefined()
      expect(screen.getByText('Manuell über Suche gespeichert')).toBeDefined()
      expect(eventCalls(fetchMock)).toEqual(['/api/event-favorites'])
    })

    it('verlinkt auf Ticketmaster, ohne den gespeicherten Ticketstatus zu zeigen', async () => {
      stubApi([BASTILLE], [])
      renderApp('/events/favoriten')
      const link = await screen.findByRole('link', { name: /Zu Ticketmaster/ })
      expect(link.getAttribute('href')).toBe(BASTILLE.url)
      expect(screen.queryByText('Zurzeit keine Tickets')).toBeNull()
    })

    it('entfernt die Karte, ohne neu zu laden', async () => {
      const fetchMock = stubApi([BASTILLE, MUSE], [])
      renderApp('/events/favoriten')
      fireEvent.click(await screen.findByRole('button', { name: 'Bastille als Favorit speichern' }))
      expect(await screen.findByText('1 gespeichert')).toBeDefined()
      expect(screen.queryByRole('heading', { name: 'Bastille' })).toBeNull()
      expect(fetchMock.mock.calls.filter(([path, init]) => isEventPath(path) && !init?.method)).toHaveLength(1)
    })

    it('zeigt ohne Favoriten einen Hinweis', async () => {
      stubApi([], [])
      renderApp('/events/favoriten')
      expect(await screen.findByText(/Noch keine Favoriten/)).toBeDefined()
    })

    it('meldet eine gestörte Datenbank', async () => {
      stubApi([], [], { loadStatus: 503 })
      renderApp('/events/favoriten')
      expect((await screen.findByRole('alert')).textContent).toContain('Datenbank nicht erreichbar')
    })
  })
})
