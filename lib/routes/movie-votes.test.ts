// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { logActivity } from '../activities/activities.js'
import { currentMemberId } from '../auth/currentMember.js'
import { setVote } from '../movies/tracked.js'
import { PUT } from './movie-votes.js'

vi.mock('../activities/activities.js', () => ({ logActivity: vi.fn() }))
vi.mock('../auth/currentMember.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../auth/currentMember.js')>()),
  currentMemberId: vi.fn(),
}))
vi.mock('../movies/tracked.js', () => ({ setVote: vi.fn() }))

const vote = (body: unknown) =>
  PUT(new Request('https://medvent.test/api/movie-votes', { method: 'PUT', body: typeof body === 'string' ? body : JSON.stringify(body) }))

describe('/api/movie-votes', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(currentMemberId).mockResolvedValue('m-anna')
    vi.mocked(setVote).mockResolvedValue('Dune')
  })

  it('speichert eine Stimme dafür nur für das eigene Profil und hält sie im Verlauf fest', async () => {
    const res = await vote({ tmdbId: 10, type: 'film', vote: 'up' })
    expect(await res.json()).toEqual({ vote: 'up' })
    expect(setVote).toHaveBeenCalledWith(10, 'film', 'm-anna', 'up')
    expect(logActivity).toHaveBeenCalledWith('m-anna', 'movie_vote_up', 'hat für Dune gestimmt')
  })

  it('hält eine Stimme dagegen als eigene Art fest', async () => {
    await vote({ tmdbId: 10, type: 'film', vote: 'down' })
    expect(logActivity).toHaveBeenCalledWith('m-anna', 'movie_vote_down', 'hat gegen Dune gestimmt')
  })

  it('nimmt eine Stimme zurück, ohne Eintrag im Verlauf', async () => {
    expect(await (await vote({ tmdbId: 10, type: 'serie', vote: null })).json()).toEqual({ vote: null })
    expect(setVote).toHaveBeenCalledWith(10, 'serie', 'm-anna', null)
    expect(logActivity).not.toHaveBeenCalled()
  })

  it('meldet 404, wenn der Titel nicht auf der Watchlist steht', async () => {
    vi.mocked(setVote).mockResolvedValue(null)
    expect((await vote({ tmdbId: 10, type: 'film', vote: 'up' })).status).toBe(404)
    expect(logActivity).not.toHaveBeenCalled()
  })

  it.each(['kein json', '{}', '{"tmdbId":10,"type":"film","vote":"vielleicht"}', '{"tmdbId":-1,"type":"film","vote":"up"}'])(
    'lehnt ungültige Eingaben ab (%s)',
    async (body) => {
      expect((await vote(body)).status).toBe(400)
      expect(setVote).not.toHaveBeenCalled()
    },
  )

  it('verlangt ein gewähltes Profil', async () => {
    vi.mocked(currentMemberId).mockResolvedValue(null)
    expect((await vote({ tmdbId: 10, type: 'film', vote: 'up' })).status).toBe(401)
    expect(setVote).not.toHaveBeenCalled()
  })
})
