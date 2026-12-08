import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SpotifyAlbum, SpotifyArtist } from '../../../shared/media.ts'
import { pageHeading, renderApp } from '../../testing/testHelpers.tsx'

const COLDPLAY: SpotifyArtist = {
  id: '4gzpq5DPGxSnKTe4SA8HAU',
  name: 'Coldplay',
  imageUrl: 'https://img.test/coldplay.jpg',
  url: 'https://open.spotify.com/artist/4gzpq5DPGxSnKTe4SA8HAU',
}
const ADELE: SpotifyArtist = { id: '4dpARuHxo51G3z768sgnrY', name: 'Adele', imageUrl: null, url: '' }
const PARACHUTES: SpotifyAlbum = {
  id: 'al1',
  title: 'Parachutes',
  artist: 'Coldplay',
  albumType: 'album',
  releaseDate: '2000-07-10',
  totalTracks: 10,
  imageUrl: null,
  url: 'https://open.spotify.com/album/al1',
}

type Options = { favorites?: SpotifyArtist[]; found?: { artists: SpotifyArtist[]; albums: SpotifyAlbum[] } }

/** Antwortet wie die Functions: Favoriten aus der Datenbank, Suche und Neuerscheinungen von Spotify */
function stubApi({ favorites = [], found = { artists: [], albums: [] } }: Options = {}, saveStatus = 200) {
  const fetchMock = vi.fn(async (path: string, init?: RequestInit) => {
    if (path.startsWith('/api/artist-favorites')) {
      if (!init?.method) return Response.json({ results: favorites })
      if (saveStatus !== 200) return Response.json({ error: 'Datenbank nicht erreichbar' }, { status: saveStatus })
      if (init.method === 'DELETE') return Response.json({ spotifyArtistId: 'x' })
      const { spotifyArtistId } = JSON.parse(String(init.body)) as { spotifyArtistId: string }
      return Response.json(found.artists.find((a) => a.id === spotifyArtistId))
    }
    if (path === '/api/spotify?list=new-releases') return Response.json({ results: [PARACHUTES] })
    return Response.json(found)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const tabs = () => screen.getByRole('navigation', { name: 'Register Musik' })
const search = (value: string) =>
  fireEvent.change(screen.getByRole('searchbox', { name: 'Künstler oder Album suchen' }), { target: { value } })
const heartNow = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name: `${name} als Favorit speichern` })
/** Herz, sobald die Favoriten geladen sind */
const heart = (name: string) =>
  waitFor(() => {
    expect(heartNow(name).disabled).toBe(false)
    return heartNow(name)
  })

describe('Bereich Musik', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('zeigt die Register und ohne Suchbegriff die Neuerscheinungen', async () => {
    stubApi()
    renderApp('/musik')
    expect(pageHeading().textContent).toBe('Musik')
    expect(within(tabs()).getAllByRole('link').map((link) => link.textContent?.trim())).toEqual(['Suche', 'Favoriten'])
    expect(screen.getByText('Neuerscheinungen der letzten zwei Wochen:')).toBeDefined()
    expect(await screen.findByRole('heading', { name: 'Parachutes' })).toBeDefined()
  })

  it('zeigt nach dem Leeren des Suchfelds wieder die Neuerscheinungen', async () => {
    stubApi({ found: { artists: [ADELE], albums: [] } })
    renderApp('/musik')
    search('adele')
    expect(await screen.findByRole('heading', { name: 'Adele' })).toBeDefined()
    expect(screen.queryByText(/Neuerscheinungen der letzten/)).toBeNull()
    search('  ')
    expect(await screen.findByRole('heading', { name: 'Parachutes' })).toBeDefined()
  })

  it('zeigt Künstler und Alben zum Suchbegriff mit Link zu Spotify', async () => {
    const fetchMock = stubApi({ found: { artists: [COLDPLAY], albums: [PARACHUTES] } })
    renderApp('/musik')
    search(' cold & play ')

    const link = await screen.findByRole('link', { name: /^Coldplay.*öffnet Spotify/ })
    expect(link.getAttribute('href')).toBe(COLDPLAY.url)
    expect(screen.getByRole('heading', { name: 'Parachutes' })).toBeDefined()
    expect(screen.getByText('Coldplay · 2000')).toBeDefined()
    expect(fetchMock).toHaveBeenCalledWith('/api/spotify?q=cold%20%26%20play', expect.anything())
  })

  it('verlinkt Einträge ohne Spotify-Adresse nicht', async () => {
    stubApi({ found: { artists: [ADELE], albums: [] } })
    renderApp('/musik')
    search('adele')
    await screen.findByRole('heading', { name: 'Adele' })
    expect(screen.queryByRole('link', { name: /Adele/ })).toBeNull()
  })

  it('ersetzt ein Bild, das nicht lädt, durch ein Icon', async () => {
    stubApi({ found: { artists: [COLDPLAY], albums: [] } })
    const { container } = renderApp('/musik')
    search('coldplay')
    await screen.findByRole('heading', { name: 'Coldplay' })
    fireEvent.error(container.querySelector('img')!)
    expect(container.querySelector('img')).toBeNull()
  })

  it('meldet, wenn nichts gefunden wurde', async () => {
    stubApi()
    renderApp('/musik')
    search('xyzxyz')
    expect(await screen.findByText('Keine Ergebnisse gefunden.')).toBeDefined()
  })

  describe('Künstler-Favoriten', () => {
    it('speichert einen Künstler, schickt nur die ID und zählt am Register mit', async () => {
      const fetchMock = stubApi({ found: { artists: [COLDPLAY], albums: [] } })
      renderApp('/musik')
      search('coldplay')
      fireEvent.click(await heart('Coldplay'))
      expect(await screen.findByRole('link', { name: 'Favoriten 1' })).toBeDefined()
      expect(heartNow('Coldplay').getAttribute('aria-pressed')).toBe('true')
      const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')
      expect(post?.[1]?.body).toBe(JSON.stringify({ spotifyArtistId: COLDPLAY.id }))
    })

    it('zeigt die Lieblingskünstler alphabetisch und entfernt sie', async () => {
      stubApi({ favorites: [ADELE, COLDPLAY] })
      renderApp('/musik/favoriten')
      expect(await screen.findByText('2 gespeichert')).toBeDefined()
      expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Adele', 'Coldplay'])

      fireEvent.click(heartNow('Adele'))
      expect(await screen.findByText('1 gespeichert')).toBeDefined()
      expect(screen.queryByRole('heading', { name: 'Adele' })).toBeNull()
    })

    it('zeigt ohne Favoriten einen Hinweis', async () => {
      stubApi()
      renderApp('/musik/favoriten')
      expect(await screen.findByText(/Noch keine Lieblingskünstler/)).toBeDefined()
    })

    it('lässt das Herz unverändert, wenn das Speichern fehlschlägt', async () => {
      stubApi({ found: { artists: [COLDPLAY], albums: [] } }, 503)
      renderApp('/musik')
      search('coldplay')
      fireEvent.click(await heart('Coldplay'))
      expect((await screen.findByRole('alert')).textContent).toContain('nicht gespeichert')
      expect(heartNow('Coldplay').getAttribute('aria-pressed')).toBe('false')
    })
  })
})
