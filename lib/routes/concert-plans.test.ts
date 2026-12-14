// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ConcertPlan, TmEvent } from '../../shared/media.js'
import { logActivity } from '../activities/activities.js'
import { currentMemberId } from '../auth/currentMember.js'
import { listPlans, planConcert, removePlan, setJoined } from '../events/plans.js'
import { getEvent } from '../events/ticketmaster.js'
import { SourceError } from '../http.js'
import { DELETE, GET, POST, PUT } from './concert-plans.js'

vi.mock('../activities/activities.js', () => ({ logActivity: vi.fn() }))
vi.mock('../auth/currentMember.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../auth/currentMember.js')>()),
  currentMemberId: vi.fn(),
}))
vi.mock('../events/plans.js', () => ({ listPlans: vi.fn(), planConcert: vi.fn(), removePlan: vi.fn(), setJoined: vi.fn() }))
vi.mock('../events/ticketmaster.js', () => ({ getEvent: vi.fn() }))

const URL_BASE = 'https://medvent.test/api/concert-plans'
const send = (method: 'POST' | 'PUT', body: string) => new Request(URL_BASE, { method, body })
const del = (query: string) => DELETE(new Request(URL_BASE + query, { method: 'DELETE' }))
const event = { id: 'e1', title: 'Konzert', date: '2026-12-20' } as TmEvent
const plan: ConcertPlan = { id: 'e1', event, memberIds: ['m-anna'] }

describe('/api/concert-plans', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(currentMemberId).mockResolvedValue('m-anna')
    vi.mocked(listPlans).mockResolvedValue([plan])
    vi.mocked(getEvent).mockResolvedValue(event)
    vi.mocked(planConcert).mockResolvedValue({ plan, created: true })
    vi.mocked(setJoined).mockResolvedValue(plan)
    vi.mocked(removePlan).mockResolvedValue(true)
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('liefert die geplanten Konzerte ab heute', async () => {
    const res = await GET()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ results: [plan] })
    expect(listPlans).toHaveBeenCalledWith(expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/))
  })

  it('plant ein Konzert mit den Daten von Ticketmaster und hält das im Verlauf fest', async () => {
    const res = await POST(send('POST', '{"tmEventId":"e1","title":"Gefälscht"}'))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual(plan)
    expect(getEvent).toHaveBeenCalledWith('e1')
    expect(planConcert).toHaveBeenCalledWith('m-anna', event)
    expect(logActivity).toHaveBeenCalledWith('m-anna', 'concert_planned', 'hat Konzert geplant')
  })

  it('meldet im Verlauf nichts, wenn das Konzert schon geplant war (mitkommen)', async () => {
    vi.mocked(planConcert).mockResolvedValue({ plan, created: false })
    expect((await POST(send('POST', '{"tmEventId":"e1"}'))).status).toBe(200)
    expect(logActivity).not.toHaveBeenCalled()
  })

  it('trägt das eigene Profil ein und aus', async () => {
    expect(await (await PUT(send('PUT', '{"tmEventId":"e1","joined":true}'))).json()).toEqual(plan)
    expect(setJoined).toHaveBeenCalledWith('e1', 'm-anna', true)
    await PUT(send('PUT', '{"tmEventId":"e1","joined":false}'))
    expect(setJoined).toHaveBeenCalledWith('e1', 'm-anna', false)
  })

  it('meldet 404, wenn das Konzert nicht (mehr) geplant ist', async () => {
    vi.mocked(setJoined).mockResolvedValue(null)
    vi.mocked(removePlan).mockResolvedValue(false)
    expect((await PUT(send('PUT', '{"tmEventId":"e1","joined":true}'))).status).toBe(404)
    expect((await del('?tmEventId=e1')).status).toBe(404)
  })

  it('löscht einen Plan', async () => {
    const res = await del('?tmEventId=e1')
    expect(await res.json()).toEqual({ tmEventId: 'e1' })
    expect(removePlan).toHaveBeenCalledWith('e1')
  })

  it.each(['kein json', '{}', '{"tmEventId":{"$ne":""}}', '{"tmEventId":"../x"}'])(
    'lehnt ungültige Eingaben beim Planen ab (%s)',
    async (body) => {
      expect((await POST(send('POST', body))).status).toBe(400)
      expect(planConcert).not.toHaveBeenCalled()
    },
  )

  it.each(['{"tmEventId":"e1"}', '{"tmEventId":"e1","joined":"ja"}', '{"joined":true}'])(
    'lehnt ungültige Eingaben beim Ein- und Austragen ab (%s)',
    async (body) => {
      expect((await PUT(send('PUT', body))).status).toBe(400)
      expect(setJoined).not.toHaveBeenCalled()
    },
  )

  it.each(['', '?tmEventId=', '?tmEventId=a%20b'])('lehnt ungültige IDs beim Löschen ab (%s)', async (query) => {
    expect((await del(query)).status).toBe(400)
    expect(removePlan).not.toHaveBeenCalled()
  })

  it('plant nichts, wenn Ticketmaster das Event nicht kennt', async () => {
    vi.mocked(getEvent).mockRejectedValue(new SourceError('ticketmaster', 404, 'HTTP 404'))
    expect((await POST(send('POST', '{"tmEventId":"e1"}'))).status).toBe(404)
    expect(planConcert).not.toHaveBeenCalled()
  })

  it('verlangt zum Planen und Ein- und Austragen ein gewähltes Profil', async () => {
    vi.mocked(currentMemberId).mockResolvedValue(null)
    expect((await POST(send('POST', '{"tmEventId":"e1"}'))).status).toBe(401)
    expect((await PUT(send('PUT', '{"tmEventId":"e1","joined":true}'))).status).toBe(401)
    expect(planConcert).not.toHaveBeenCalled()
    expect(setJoined).not.toHaveBeenCalled()
  })

  it('meldet eine gestörte Datenbank mit 503 ohne Details', async () => {
    const failure = Object.assign(new Error('mongodb+srv://user:geheim@cluster'), { name: 'MongoServerSelectionError' })
    vi.mocked(listPlans).mockRejectedValue(failure)
    vi.mocked(removePlan).mockRejectedValue(failure)
    for (const res of [await GET(), await del('?tmEventId=e1')]) {
      expect(res.status).toBe(503)
      expect(await res.json()).toEqual({ error: 'Datenbank nicht erreichbar' })
    }
  })
})
