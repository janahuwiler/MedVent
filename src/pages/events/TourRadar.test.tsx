import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ArtistTour, SpotifyArtist, TourDate } from '../../../shared/media.ts'
import { renderApp } from '../../testing/testHelpers.tsx'
import { datesOf, radarArtists } from './radarArtists.ts'

const artist = (id: string, name: string): SpotifyArtist => ({ id, name, imageUrl: null, url: '' })
const MUSE = artist('a1', 'Muse')
const ADELE = artist('a2', 'Adele')
const BASTILLE = artist('a3', 'Bastille')
const ZAZ = artist('a4', 'Zaz')
const date = (id: string, city: string, country: string): TourDate => ({
  id,
  date: '2026-12-07',
  time: '20:00:00',
  city,
  country,
  venue: 'Hallenstadion',
  online: false,
  ticketsAvailable: true,
  url: `https://tickets/${id}`,
})

type Options = { favorites?: SpotifyArtist[]; me?: object; tours?: ArtistTour[]; tourStatus?: number }

/** Antwortet wie die Functions; der Tour-Radar liefert für jeden angefragten Künstler den passenden Eintrag aus tours */
function stubApi({ favorites = [], me = { connected: false }, tours = [], tourStatus = 200 }: Options) {
  const fetchMock = vi.fn(async (path: string) => {
    if (path === '/api/artist-favorites') return Response.json({ results: favorites })
    if (path === '/api/spotify-me') return Response.json(me)
    if (path.startsWith('/api/tour-radar')) {
      if (tourStatus !== 200) return Response.json({ error: 'Interner Fehler' }, { status: tourStatus })
      const asked = new URL(path, 'https://x.test').searchParams.getAll('artist')
      return Response.json({ results: tours.filter((t) => asked.includes(t.artist.trim())) })
    }
    return Response.json({ results: [] })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const tourCalls = (fetchMock: ReturnType<typeof stubApi>) =>
  fetchMock.mock.calls.map(([path]) => path).filter((path) => path.startsWith('/api/tour-radar'))
const column = (name: string) => screen.getByRole('region', { name })

describe('radarArtists', () => {
  it('trennt erkannte Künstler (mit Rang) von den übrigen Lieblingskünstlern, ohne Doppelte', () => {
    expect(radarArtists([MUSE, BASTILLE], [BASTILLE, ZAZ, ADELE])).toEqual({
      detected: [
        { artist: MUSE, rank: 1, favorite: false },
        { artist: BASTILLE, rank: 2, favorite: true },
      ],
      favorites: [
        { artist: ADELE, rank: null, favorite: true },
        { artist: ZAZ, rank: null, favorite: true },
      ],
    })
  })

  it('findet die Konzerte auch bei abweichenden Leerzeichen und meldet fehlende Künstler als nicht verfügbar', () => {
    const tours = [{ artist: 'Muse', dates: [date('e1', 'Zürich', 'CH')] }]
    expect(datesOf(tours, ' muse ')).toHaveLength(1)
    expect(datesOf(tours, 'Adele')).toBeNull()
  })
})

describe('Tour-Radar', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('zeigt ohne Spotify die Lieblingskünstler rechts und links einen Hinweis zum Verbinden', async () => {
    stubApi({
      favorites: [MUSE, ADELE],
      tours: [
        { artist: 'Adele', dates: [] },
        { artist: 'Muse', dates: [date('e1', 'Zürich', 'CH')] },
      ],
    })
    renderApp('/events/tour-radar')

    const muse = (await screen.findByRole('heading', { name: 'Muse' })).closest('article')!
    expect(within(column('Deine Lieblingskünstler')).getByRole('heading', { name: 'Adele' })).toBeDefined()
    expect(within(muse).getByLabelText('Lieblingskünstler')).toBeDefined()
    expect(await within(muse).findByText('Zürich, CH · Hallenstadion')).toBeDefined()
    expect(within(muse).getByRole('link', { name: /Tickets/ }).getAttribute('href')).toBe('https://tickets/e1')
    expect(screen.getByText('Aktuell keine Tourdaten bekannt.')).toBeDefined()
    expect(screen.queryByRole('group', { name: 'Gebiet' })).toBeNull()
    expect(within(column('Automatisch erkannt')).getByText(/Verbinde Spotify/)).toBeDefined()
    expect(screen.getByText('2 Künstler erkannt')).toBeDefined()
  })

  it('zeigt die erkannten Künstler links mit Rang und Herz, Doppelte nur dort', async () => {
    const fetchMock = stubApi({
      favorites: [ADELE, ZAZ],
      me: { connected: true, artists: [MUSE, ADELE] },
      tours: [],
    })
    renderApp('/events/tour-radar')

    const left = await waitFor(() => column('Automatisch erkannt'))
    const adele = (await within(left).findByRole('heading', { name: 'Adele' })).closest('article')!
    expect(within(adele).getByText('#2 in deinen Top-Künstlern auf Spotify')).toBeDefined()
    expect(within(adele).getByLabelText('Lieblingskünstler')).toBeDefined()
    const muse = within(left).getByRole('heading', { name: 'Muse' }).closest('article')!
    expect(within(muse).queryByLabelText('Lieblingskünstler')).toBeNull()
    const right = column('Deine Lieblingskünstler')
    expect(within(right).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Zaz'])
    expect(within(right).getByLabelText('Lieblingskünstler')).toBeDefined()
    expect(screen.getByText('3 Künstler erkannt')).toBeDefined()
    expect(screen.getByRole('link', { name: 'Spotify trennen' }).getAttribute('href')).toBe('/api/spotify-auth?action=logout&from=tour-radar')
    expect(tourCalls(fetchMock).sort()).toEqual(['/api/tour-radar?artist=Muse&artist=Adele', '/api/tour-radar?artist=Zaz'])
  })

  it('schickt Namen mit Leerzeichen als %20, damit jeder Server sie gleich liest', async () => {
    const fetchMock = stubApi({ favorites: [artist('a5', 'Dermot Kennedy')], tours: [] })
    renderApp('/events/tour-radar')
    await screen.findByRole('heading', { name: 'Dermot Kennedy' })
    await waitFor(() => expect(tourCalls(fetchMock)).toEqual(['/api/tour-radar?artist=Dermot%20Kennedy']))
  })

  it('lädt nicht endlos, wenn ein Künstler in der Antwort fehlt', async () => {
    stubApi({ favorites: [MUSE, ADELE], tours: [{ artist: 'Muse', dates: [] }] })
    renderApp('/events/tour-radar')
    expect(await screen.findByText('Tourdaten zurzeit nicht verfügbar.')).toBeDefined()
    expect(screen.queryByText('Lade Tourdaten…')).toBeNull()
  })

  it('zeigt ohne Künstler Hinweise in beiden Spalten und fragt Ticketmaster nicht ab', async () => {
    const fetchMock = stubApi({})
    renderApp('/events/tour-radar')
    expect(await screen.findByText(/Noch keine Lieblingskünstler/)).toBeDefined()
    expect(tourCalls(fetchMock)).toEqual([])
  })

  it.each([
    ['?spotify=fehler', {}, /Verbindung mit Spotify hat nicht geklappt/],
    ['', { connected: false, error: 'Dieses Spotify-Konto ist für MedVent nicht freigeschaltet.' }, /nicht freigeschaltet/],
  ])('meldet Probleme mit Spotify (%s)', async (query, me, message) => {
    stubApi({ me: { connected: false, ...me } })
    renderApp(`/events/tour-radar${query}`)
    expect((await screen.findByRole('alert')).textContent).toMatch(message)
  })

  it('meldet einen Fehler beim Laden der Tourdaten', async () => {
    stubApi({ favorites: [MUSE], tourStatus: 500 })
    renderApp('/events/tour-radar')
    expect((await screen.findByRole('alert')).textContent).toContain('Interner Fehler')
    expect(screen.getByText('Tourdaten zurzeit nicht verfügbar.')).toBeDefined()
  })
})
