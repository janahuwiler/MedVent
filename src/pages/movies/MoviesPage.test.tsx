import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Movie } from '../../../shared/media.ts'
import { pageHeading, renderApp } from '../../testing/testHelpers.tsx'

const DUNE: Movie = {
  id: 438631,
  title: 'Dune',
  type: 'film',
  year: '2021',
  genre: 'Science Fiction',
  rating: 7.8,
  overview: 'Paul Atreides reist nach Arrakis.',
  posterPath: null,
}
const SHOGUN: Movie = { ...DUNE, id: 126308, title: 'Shōgun', type: 'serie', year: '2024', genre: 'Drama', rating: 8.6 }

/** Antwort von TMDB; gespeicherte Filme gibt es in diesen Tests keine */
function stubFetch(status: number, body: unknown) {
  const fetchMock = vi.fn(async (path: string) =>
    path === '/api/movies' ? Response.json({ results: [] }) : Response.json(body, { status }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const tabs = () => screen.getByRole('navigation', { name: 'Register Filme & Serien' })

describe('Bereich Filme & Serien', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('zeigt die Register und öffnet zuerst die Suche', () => {
    stubFetch(200, { results: [] })
    renderApp('/filme')
    expect(pageHeading().textContent).toBe('Filme & Serien')
    for (const name of ['Suche', 'Favoriten', 'Watchlist', 'Kino-Planer']) {
      expect(within(tabs()).getByRole('link', { name })).toBeDefined()
    }
    expect(within(tabs()).getByRole('link', { name: 'Suche' }).getAttribute('aria-current')).toBe('page')
  })

  it('wechselt per Klick das Register und markiert es', () => {
    stubFetch(200, { results: [] })
    renderApp('/filme')
    fireEvent.click(within(tabs()).getByRole('link', { name: 'Watchlist' }))
    expect(within(tabs()).getByRole('link', { name: 'Watchlist' }).getAttribute('aria-current')).toBe('page')
    expect(within(tabs()).getByRole('link', { name: 'Suche' }).getAttribute('aria-current')).toBeNull()
    expect(screen.getByText(/Jedes Mitglied kann abstimmen/)).toBeDefined()
  })

  describe('Register Suche', () => {
    it('zeigt ohne Suchbegriff die Trending-Liste', async () => {
      const fetchMock = stubFetch(200, { results: [DUNE, SHOGUN] })
      renderApp('/filme')
      expect(screen.getByText('Trending diese Woche:')).toBeDefined()
      expect(await screen.findByRole('heading', { name: 'Dune' })).toBeDefined()
      expect(screen.getByText('7.8')).toBeDefined()
      expect(fetchMock).toHaveBeenCalledWith('/api/tmdb?list=trending', expect.anything())
    })

    it('sucht erst, wenn kurz nicht mehr getippt wird', async () => {
      const fetchMock = stubFetch(200, { results: [DUNE] })
      renderApp('/filme')
      fireEvent.change(screen.getByRole('searchbox', { name: 'Film oder Serie suchen' }), {
        target: { value: 'dune & co' },
      })
      expect(fetchMock).not.toHaveBeenCalledWith('/api/tmdb?q=dune%20%26%20co', expect.anything())
      await waitFor(() =>
        expect(fetchMock).toHaveBeenCalledWith('/api/tmdb?q=dune%20%26%20co', expect.anything()),
      )
      expect(screen.queryByText('Trending diese Woche:')).toBeNull()
    })

    it('filtert nach Filmen oder Serien', async () => {
      stubFetch(200, { results: [DUNE, SHOGUN] })
      renderApp('/filme')
      await screen.findByRole('heading', { name: 'Dune' })

      fireEvent.click(screen.getByRole('button', { name: 'Serien' }))
      expect(screen.queryByRole('heading', { name: 'Dune' })).toBeNull()
      expect(screen.getByRole('heading', { name: 'Shōgun' })).toBeDefined()
      expect(screen.getByRole('button', { name: 'Serien' }).getAttribute('aria-pressed')).toBe('true')

      fireEvent.click(screen.getByRole('button', { name: 'Filme' }))
      expect(screen.getByRole('heading', { name: 'Dune' })).toBeDefined()
      expect(screen.queryByRole('heading', { name: 'Shōgun' })).toBeNull()
    })

    it('meldet, wenn nichts gefunden wurde', async () => {
      stubFetch(200, { results: [] })
      renderApp('/filme')
      expect(await screen.findByText('Keine Ergebnisse gefunden.')).toBeDefined()
    })

    it('zeigt die Fehlermeldung, wenn TMDB nicht erreichbar ist', async () => {
      stubFetch(502, { error: 'Datenquelle nicht erreichbar', source: 'tmdb' })
      renderApp('/filme')
      const alerts = await screen.findAllByRole('alert')
      expect(alerts.some((alert) => alert.textContent?.includes('Datenquelle nicht erreichbar'))).toBe(true)
    })
  })

  it('zeigt im Kino-Planer die geplanten Besuche und die aktuellen Kinofilme', async () => {
    const visit = { id: 'a1', movieId: 20, movieTitle: 'Alien', cinema: 'Kino', date: '2099-01-01', time: '20:00', memberIds: ['m-anna'] }
    const fetchMock = vi.fn(async (path: string) =>
      Response.json({ results: path === '/api/appointments' ? [visit] : path.startsWith('/api/tmdb') ? [DUNE] : [] }),
    )
    vi.stubGlobal('fetch', fetchMock)
    renderApp('/filme/kino')
    expect(screen.getByRole('heading', { name: 'Jetzt im Kino' })).toBeDefined()
    expect(await screen.findByRole('heading', { name: 'Dune' })).toBeDefined()
    expect(screen.getByRole('heading', { name: 'Alien' })).toBeDefined()
    expect(screen.getByText('Kino · 01.01.2099 · 20:00 Uhr')).toBeDefined()
    expect(fetchMock).toHaveBeenCalledWith('/api/tmdb?list=now-playing', expect.anything())
  })
})
