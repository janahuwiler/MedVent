// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Activity } from '../../shared/media.js'
import { listRecent } from '../activities/activities.js'
import { currentMemberId } from '../auth/currentMember.js'
import { GET } from './activities.js'

vi.mock('../activities/activities.js', () => ({ listRecent: vi.fn() }))
vi.mock('../auth/currentMember.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../auth/currentMember.js')>()),
  currentMemberId: vi.fn(),
}))

const request = () => GET(new Request('https://medvent.test/api/activities'))
const activity: Activity = { id: 'a1', type: 'movie_vote_up', memberId: 'm-ben', text: 'hat für Dune gestimmt', createdAt: '2026-12-15T10:00:00.000Z' }

describe('/api/activities', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(currentMemberId).mockResolvedValue('m-anna')
    vi.mocked(listRecent).mockResolvedValue([activity])
  })

  it('liefert die Aktivitäten, die das gewählte Profil sehen darf, ohne CDN-Cache', async () => {
    const res = await request()
    expect(await res.json()).toEqual({ results: [activity] })
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    expect(listRecent).toHaveBeenCalledWith('m-anna')
  })

  it('verlangt ein gewähltes Profil', async () => {
    vi.mocked(currentMemberId).mockResolvedValue(null)
    expect((await request()).status).toBe(401)
    expect(listRecent).not.toHaveBeenCalled()
  })

  it('meldet eine gestörte Datenbank mit 503', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(listRecent).mockRejectedValue(Object.assign(new Error('x'), { name: 'MongoServerSelectionError' }))
    expect((await request()).status).toBe(503)
  })
})
