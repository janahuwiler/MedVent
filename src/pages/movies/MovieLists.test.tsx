import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Movie, TrackedMovie } from '../../../shared/media.ts'
import { renderApp } from '../../testing/testHelpers.tsx'

const DUNE: Movie = {
  id: 10,
  title: 'Dune',
  type: 'film',
  year: '2021',
  genre: 'Science Fiction',
  rating: 7.8,
  overview: '',
  posterPath: null,
}
// gleiche ID wie DUNE, aber eine Serie
const SHOGUN: Movie = { ...DUNE, title: 'Shōgun', type: 'serie' }
const ALIEN: Movie = { ...DUNE, id: 20, title: 'Alien' }

const favorite = (movie: Movie): TrackedMovie => ({ movie, isFavorite: true, isWatchlist: false, votes: {} })

/** Antwortet wie die Functions: gespeicherte Filme aus der Datenbank, Suchtreffer von TMDB */
function stubApi(tracked: TrackedMovie[], found: Movie[], { saveStatus = 200, loadStatus = 200 } = {}) {
  const fetchMock = vi.fn(async (path: string, init?: RequestInit) => {
    if (path !== '/api/movies') return Response.json({ results: found })
    const status = init?.method ? saveStatus : loadStatus
    if (status !== 200) return Response.json({ error: 'Datenbank nicht erreichbar' }, { status })
    if (!init?.method) return Response.json({ results: tracked })
    const { tmdbId, type, active } = JSON.parse(String(init.body)) as { tmdbId: number; type: string; active: boolean }
    return Response.json({ movie: active ? found.find((m) => m.id === tmdbId && m.type === type) : null })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const saves = (fetchMock: ReturnType<typeof stubApi>) =>
  fetchMock.mock.calls.filter(([, init]) => init?.method).map(([, init]) => JSON.parse(String(init?.body)) as unknown)

const buttonNow = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })
const pressed = (name: string) => buttonNow(name).getAttribute('aria-pressed')

/** Button, sobald die Listen geladen sind */
const button = (name: string) =>
  waitFor(() => {
    expect(buttonNow(name).disabled).toBe(false)
    return buttonNow(name)
  })
const tab = (name: string) => screen.findByRole('link', { name })

describe('Film-Favoriten und Watchlist', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('zeigt in der Suche, was gemerkt ist, und unterscheidet Film und Serie mit gleicher ID', async () => {
    stubApi([favorite(DUNE)], [DUNE, SHOGUN])
    renderApp('/filme')
    await button('Dune als Favorit merken')
    expect(pressed('Dune als Favorit merken')).toBe('true')
    expect(pressed('Dune auf die Watchlist')).toBe('false')
    expect(pressed('Shōgun als Favorit merken')).toBe('false')
  })

  it('merkt einen Film auf beiden Listen und zählt an den Registern mit', async () => {
    const fetchMock = stubApi([], [DUNE])
    renderApp('/filme')
    fireEvent.click(await button('Dune als Favorit merken'))
    expect(await tab('Favoriten 1')).toBeDefined()
    fireEvent.click(buttonNow('Dune auf die Watchlist'))
    expect(await tab('Watchlist 1')).toBeDefined()
    expect(pressed('Dune als Favorit merken')).toBe('true')
    expect(saves(fetchMock)).toEqual([
      { tmdbId: 10, type: 'film', list: 'favorite', active: true },
      { tmdbId: 10, type: 'film', list: 'watchlist', active: true },
    ])
  })

  it('nimmt einen Film von einer Liste und lässt ihn auf der anderen', async () => {
    const fetchMock = stubApi([{ movie: DUNE, isFavorite: true, isWatchlist: true, votes: {} }], [DUNE])
    renderApp('/filme')
    fireEvent.click(await button('Dune als Favorit merken'))
    await waitFor(() => expect(pressed('Dune als Favorit merken')).toBe('false'))
    expect(pressed('Dune auf die Watchlist')).toBe('true')
    expect(saves(fetchMock)).toEqual([{ tmdbId: 10, type: 'film', list: 'favorite', active: false }])
  })

  it('bietet Herz und Lesezeichen auch im Kino-Planer an', async () => {
    stubApi([], [DUNE])
    renderApp('/filme/kino')
    expect(await button('Dune als Favorit merken')).toBeDefined()
    expect(buttonNow('Dune auf die Watchlist')).toBeDefined()
  })

  it('lädt die Listen einmal und zeigt sie beim Registerwechsel sofort', async () => {
    const fetchMock = stubApi([favorite(ALIEN)], [DUNE])
    renderApp('/filme')
    fireEvent.click(await button('Dune als Favorit merken'))
    fireEvent.click(await tab('Favoriten 2'))

    // ohne Warten: nichts wird nachgeladen; zuletzt gemerkte zuerst
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Deine Film-Favoriten',
      'Dune',
      'Alien',
    ])
    expect(fetchMock.mock.calls.filter(([path, init]) => path === '/api/movies' && !init?.method)).toHaveLength(1)
  })

  it('entfernt im Register Favoriten die Karte', async () => {
    stubApi([favorite(DUNE), favorite(ALIEN)], [])
    renderApp('/filme/favoriten')
    expect(await screen.findByText('2 gespeichert')).toBeDefined()
    fireEvent.click(buttonNow('Dune als Favorit merken'))
    expect(await screen.findByText('1 gespeichert')).toBeDefined()
    expect(screen.queryByRole('heading', { name: 'Dune' })).toBeNull()
  })

  it('zeigt im Register Watchlist nur Filme der Watchlist', async () => {
    stubApi([favorite(DUNE), { movie: ALIEN, isFavorite: false, isWatchlist: true, votes: {} }], [])
    renderApp('/filme/watchlist')
    expect(await screen.findByRole('heading', { name: 'Alien' })).toBeDefined()
    expect(screen.queryByRole('heading', { name: 'Dune' })).toBeNull()
  })

  it.each([
    ['/filme/favoriten', /Noch keine Favoriten/],
    ['/filme/watchlist', /Noch nichts auf der Watchlist/],
  ])('zeigt ohne Einträge einen Hinweis (%s)', async (path, text) => {
    stubApi([], [])
    renderApp(path)
    expect(await screen.findByText(text)).toBeDefined()
  })

  it('lässt alles unverändert, wenn das Speichern fehlschlägt', async () => {
    stubApi([], [DUNE], { saveStatus: 503 })
    renderApp('/filme')
    fireEvent.click(await button('Dune als Favorit merken'))
    expect((await screen.findByRole('alert')).textContent).toContain('nicht gespeichert')
    expect(pressed('Dune als Favorit merken')).toBe('false')
  })

  it('zeigt die Suche auch ohne Datenbank, dann ohne Herz und Lesezeichen', async () => {
    stubApi([], [DUNE], { loadStatus: 503 })
    renderApp('/filme')
    expect(await screen.findByRole('heading', { name: 'Dune' })).toBeDefined()
    expect((await screen.findByRole('alert')).textContent).toContain('Datenbank nicht erreichbar')
    expect(screen.queryByRole('button', { name: /Dune/ })).toBeNull()
  })
})
