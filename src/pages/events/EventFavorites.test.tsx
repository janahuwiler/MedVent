import { cleanup, fireEvent, screen } from '@testing-library/react'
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
  address: '',
  genre: 'Rock',
  ticketsAvailable: true,
  url: '',
  imageUrl: null,
  description: '',
})
const BASTILLE = event('e1', 'Bastille')
const MUSE = event('e2', 'Muse')

/** Antwortet wie die Functions: Favoriten aus ids, Events von Ticketmaster; saveStatus = Antwort beim Speichern */
function stubApi(ids: string[], events: TmEvent[], { saveStatus = 200, loadStatus = 200 } = {}) {
  const fetchMock = vi.fn(async (path: string, init?: RequestInit) => {
    if (!path.startsWith('/api/event-favorites')) return Response.json({ results: events })
    const status = init?.method ? saveStatus : loadStatus
    return Response.json(status === 200 ? { ids } : { error: 'Datenbank nicht erreichbar' }, { status })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const heart = (title: string) => screen.findByRole('button', { name: `${title} merken` })

describe('Event-Favoriten', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  describe('in der Suche', () => {
    it('zeigt, welche Events gemerkt sind', async () => {
      stubApi(['e1'], [BASTILLE, MUSE])
      renderApp('/events')
      expect((await heart('Bastille')).getAttribute('aria-pressed')).toBe('true')
      expect((await heart('Muse')).getAttribute('aria-pressed')).toBe('false')
    })

    it('merkt ein Event sofort und speichert es einmal, auch bei Doppelklick', async () => {
      const fetchMock = stubApi([], [BASTILLE])
      renderApp('/events')
      const button = await heart('Bastille')
      fireEvent.click(button)
      fireEvent.click(button)
      expect(button.getAttribute('aria-pressed')).toBe('true')

      const saves = fetchMock.mock.calls.filter(([, init]) => init?.method)
      expect(saves).toHaveLength(1)
      expect(saves[0]).toEqual([
        '/api/event-favorites',
        expect.objectContaining({ method: 'POST', body: '{"tmEventId":"e1"}' }),
      ])
    })

    it('entfernt ein gemerktes Event', async () => {
      const fetchMock = stubApi(['e1'], [BASTILLE])
      renderApp('/events')
      const button = await heart('Bastille')
      fireEvent.click(button)
      expect(button.getAttribute('aria-pressed')).toBe('false')
      expect(fetchMock).toHaveBeenLastCalledWith(
        '/api/event-favorites?tmEventId=e1',
        expect.objectContaining({ method: 'DELETE' }),
      )
    })

    it('nimmt die Änderung zurück, wenn das Speichern fehlschlägt', async () => {
      stubApi([], [BASTILLE], { saveStatus: 503 })
      renderApp('/events')
      const button = await heart('Bastille')
      fireEvent.click(button)
      expect((await screen.findByRole('alert')).textContent).toContain('nicht gespeichert')
      expect(button.getAttribute('aria-pressed')).toBe('false')
    })

    it('zeigt die Events auch ohne Datenbank, dann ohne Herz', async () => {
      stubApi([], [BASTILLE], { loadStatus: 503 })
      renderApp('/events')
      expect(await screen.findByRole('heading', { name: 'Bastille' })).toBeDefined()
      expect((await screen.findByRole('alert')).textContent).toContain('Datenbank nicht erreichbar')
      expect(screen.queryByRole('button', { name: /merken/ })).toBeNull()
    })
  })

  describe('im Register Favoriten', () => {
    it('lädt alle gemerkten Events mit einer Anfrage', async () => {
      const fetchMock = stubApi(['e1', 'e2'], [BASTILLE, MUSE])
      renderApp('/events/favoriten')
      expect(await screen.findByRole('heading', { name: 'Bastille' })).toBeDefined()
      expect(screen.getByRole('heading', { name: 'Muse' })).toBeDefined()
      expect(screen.getByText('2 gespeichert')).toBeDefined()
      expect(fetchMock).toHaveBeenCalledWith('/api/ticketmaster?ids=e1,e2', expect.anything())
    })

    it('entfernt die Karte, ohne die Liste neu zu laden', async () => {
      const fetchMock = stubApi(['e1', 'e2'], [BASTILLE, MUSE])
      renderApp('/events/favoriten')
      fireEvent.click(await heart('Bastille'))
      expect(screen.queryByRole('heading', { name: 'Bastille' })).toBeNull()
      expect(screen.getByText('1 gespeichert')).toBeDefined()
      expect(fetchMock.mock.calls.filter(([path]) => path.startsWith('/api/ticketmaster'))).toHaveLength(1)
    })

    it('weist auf nicht mehr verfügbare Events hin und entfernt sie auf Wunsch', async () => {
      const fetchMock = stubApi(['e1', 'alt'], [BASTILLE])
      renderApp('/events/favoriten')
      expect(await screen.findByText(/1 gemerktes Event ist/)).toBeDefined()
      fireEvent.click(screen.getByRole('button', { name: 'Entfernen' }))
      expect(screen.queryByText(/nicht mehr verfügbar/)).toBeNull()
      expect(fetchMock).toHaveBeenLastCalledWith(
        '/api/event-favorites?tmEventId=alt',
        expect.objectContaining({ method: 'DELETE' }),
      )
    })

    it('zeigt ohne Favoriten einen Hinweis und fragt Ticketmaster nicht ab', async () => {
      const fetchMock = stubApi([], [])
      renderApp('/events/favoriten')
      expect(await screen.findByText(/Noch keine Favoriten/)).toBeDefined()
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('meldet eine gestörte Datenbank', async () => {
      stubApi([], [], { loadStatus: 503 })
      renderApp('/events/favoriten')
      expect((await screen.findByRole('alert')).textContent).toContain('Datenbank nicht erreichbar')
    })
  })
})
