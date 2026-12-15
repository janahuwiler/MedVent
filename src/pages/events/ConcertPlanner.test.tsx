import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ConcertPlan, TmEvent } from '../../../shared/media.ts'
import { renderApp } from '../../testing/testHelpers.tsx'

const event = (id: string, title: string): TmEvent => ({
  id,
  title,
  date: '2026-12-20',
  time: '20:00:00',
  city: 'Zürich',
  venue: 'Hallenstadion',
  genre: 'Rock',
  ticketsAvailable: true,
  url: 'https://www.ticketmaster.ch/event/1',
})
const BASTILLE = event('e1', 'Bastille')
const MUSE = event('e2', 'Muse')

/** Antwortet wie die Functions; der Plan gehört Ben, Anna (angemeldet) ist noch nicht dabei */
function stubApi(plans: ConcertPlan[], { saveStatus = 200 } = {}) {
  const fetchMock = vi.fn(async (path: string, init?: RequestInit) => {
    if (path === '/api/spotify-me') return Response.json({ connected: false })
    if (path === '/api/members') return Response.json({ results: [{ id: 'm-anna', name: 'Anna' }, { id: 'm-ben', name: 'Ben' }] })
    if (!path.startsWith('/api/concert-plans')) return Response.json({ results: path.startsWith('/api/ticketmaster') ? [BASTILLE, MUSE] : [] })
    if (init?.method && saveStatus !== 200) return Response.json({ error: 'Datenbank nicht erreichbar' }, { status: saveStatus })
    const body = init?.body ? (JSON.parse(String(init.body)) as { tmEventId: string; joined?: boolean }) : null
    if (init?.method === 'POST') return Response.json({ id: body!.tmEventId, event: MUSE, memberIds: ['m-anna'] })
    if (init?.method === 'PUT') {
      const memberIds = body!.joined ? ['m-ben', 'm-anna'] : ['m-ben']
      return Response.json({ ...plans[0], memberIds })
    }
    if (init?.method === 'DELETE') return Response.json({ tmEventId: 'e1' })
    return Response.json({ results: plans })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const planOfBen: ConcertPlan = { id: 'e1', event: BASTILLE, memberIds: ['m-ben'] }
const participants = () => within(screen.getByRole('list', { name: 'Wer kommt mit' }))

describe('Konzert-Planer', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('zeigt geplante Konzerte mit den Teilnehmenden', async () => {
    stubApi([planOfBen])
    renderApp('/events/planer')
    expect(await screen.findByRole('heading', { name: 'Bastille' })).toBeTruthy()
    await waitFor(() => expect(participants().getByText('Ben')).toBeTruthy())
    expect(screen.getByText(/Zürich · Hallenstadion/)).toBeTruthy()
  })

  it('trägt das eigene Profil mit «Bin dabei» ein und mit «Doch nicht» wieder aus', async () => {
    const fetchMock = stubApi([planOfBen])
    renderApp('/events/planer')
    fireEvent.click(await screen.findByRole('button', { name: 'Bin dabei' }))
    await waitFor(() => expect(participants().getByText('Anna')).toBeTruthy())
    expect(fetchMock).toHaveBeenCalledWith('/api/concert-plans', expect.objectContaining({ method: 'PUT', body: '{"tmEventId":"e1","joined":true}' }))

    fireEvent.click(screen.getByRole('button', { name: 'Doch nicht' }))
    await waitFor(() => expect(participants().queryByText('Anna')).toBeNull())
  })

  it('löscht ein geplantes Konzert nach Rückfrage', async () => {
    stubApi([planOfBen])
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderApp('/events/planer')
    fireEvent.click(await screen.findByRole('button', { name: 'Geplantes Konzert Bastille löschen' }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Bastille' })).toBeNull())
    expect(screen.getByText(/Noch nichts geplant/)).toBeTruthy()
  })

  it('plant ein Konzert aus der Suche; danach steht es im Konzert-Planer', async () => {
    const fetchMock = stubApi([planOfBen])
    renderApp('/events')
    // Bastille ist schon geplant, Muse noch nicht
    await waitFor(() => expect(screen.getAllByText('Im Konzert-Planer')).toHaveLength(1))
    fireEvent.click(screen.getByRole('button', { name: /Konzert planen für Muse/ }))
    await waitFor(() => expect(screen.getAllByText('Im Konzert-Planer')).toHaveLength(2))
    expect(fetchMock).toHaveBeenCalledWith('/api/concert-plans', expect.objectContaining({ method: 'POST', body: '{"tmEventId":"e2"}' }))
  })

  it('meldet, wenn das Speichern nicht klappt', async () => {
    stubApi([planOfBen], { saveStatus: 503 })
    renderApp('/events/planer')
    fireEvent.click(await screen.findByRole('button', { name: 'Bin dabei' }))
    expect(await screen.findByText('Eintragen hat nicht geklappt.')).toBeTruthy()
  })
})
