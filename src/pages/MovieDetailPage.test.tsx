import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Movie } from '../../shared/media.ts'
import { pageHeading, renderApp, stubFetch } from '../testing/testHelpers.tsx'

const DUNE: Movie = {
  id: 438631,
  title: 'Dune',
  type: 'film',
  year: '2021',
  genre: 'Science-Fiction',
  rating: 7.8,
  overview: 'Paul Atreides reist nach Arrakis.',
  posterPath: '/dune.jpg',
}

describe('Detailseite Film/Serie', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('zeigt einen Film mit Eckdaten, Bewertung und Beschreibung', async () => {
    const fetchMock = stubFetch(200, DUNE)
    renderApp('/filme/film/438631')

    expect(screen.getByRole('status').textContent).toContain('Wird geladen')
    expect(await screen.findByRole('heading', { level: 1, name: 'Dune' })).toBeDefined()
    expect(screen.getByText('Film · 2021 · Science-Fiction')).toBeDefined()
    expect(screen.getByText('7.8')).toBeDefined()
    expect(screen.getByText('Paul Atreides reist nach Arrakis.')).toBeDefined()
    expect(screen.getByRole('link', { name: /Auf TMDB ansehen/ }).getAttribute('href')).toBe(
      'https://www.themoviedb.org/movie/438631',
    )
    expect(fetchMock).toHaveBeenCalledWith('/api/tmdb?type=film&id=438631', expect.anything())
  })

  it('fragt bei einer Serie den passenden Typ ab', async () => {
    const fetchMock = stubFetch(200, { ...DUNE, type: 'serie', title: 'Dune: Prophecy' })
    renderApp('/filme/serie/90228')
    expect(await screen.findByText(/^Serie · /)).toBeDefined()
    expect(fetchMock).toHaveBeenCalledWith('/api/tmdb?type=serie&id=90228', expect.anything())
  })

  it('meldet einen Eintrag, den es bei TMDB nicht gibt', async () => {
    stubFetch(404, { error: 'Nicht gefunden' })
    renderApp('/filme/film/999999999')
    expect(await screen.findByRole('heading', { level: 1, name: 'Film nicht gefunden' })).toBeDefined()
  })

  it('zeigt die Fehlermeldung, wenn TMDB nicht erreichbar ist', async () => {
    stubFetch(502, { error: 'Datenquelle nicht erreichbar', source: 'tmdb' })
    renderApp('/filme/film/438631')
    expect((await screen.findByRole('alert')).textContent).toContain('Datenquelle nicht erreichbar')
  })

  it('zeigt bei ungültigen Adressen die 404-Seite, ohne etwas abzufragen', () => {
    const fetchMock = stubFetch(200, {})
    for (const path of ['/filme/buch/1', '/filme/film/abc']) {
      renderApp(path)
      expect(pageHeading().textContent).toBe('Seite nicht gefunden')
      cleanup()
    }
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('führt mit «Zurück» zur vorherigen Seite', async () => {
    stubFetch(200, DUNE)
    renderApp('/suche?q=dune', '/filme/film/438631')
    await screen.findByRole('heading', { level: 1, name: 'Dune' })
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }))
    expect(pageHeading().textContent).toBe('Suche')
  })

  it('führt mit «Zurück» zum Bereich, wenn die Detailseite direkt aufgerufen wurde', async () => {
    stubFetch(200, DUNE)
    renderApp('/filme/film/438631')
    await screen.findByRole('heading', { level: 1, name: 'Dune' })
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }))
    expect(pageHeading().textContent).toBe('Filme')
  })
})
