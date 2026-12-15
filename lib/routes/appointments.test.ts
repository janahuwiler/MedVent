// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Appointment, Movie } from '../../shared/media.js'
import { logActivity } from '../activities/activities.js'
import { currentMemberId } from '../auth/currentMember.js'
import { listMembers } from '../auth/members.js'
import { createAppointment, listUpcoming, removeAppointment, setJoined } from '../movies/appointments.js'
import { getMovie } from '../movies/tmdb.js'
import { DELETE, GET, POST, PUT } from './appointments.js'

vi.mock('../activities/activities.js', () => ({ logActivity: vi.fn() }))
vi.mock('../auth/currentMember.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../auth/currentMember.js')>()),
  currentMemberId: vi.fn(),
}))
vi.mock('../auth/members.js', () => ({ listMembers: vi.fn() }))
vi.mock('../movies/appointments.js', async (importOriginal) => ({
  // todayInSwitzerland bleibt echt
  ...(await importOriginal<typeof import('../movies/appointments.js')>()),
  createAppointment: vi.fn(),
  listUpcoming: vi.fn(),
  removeAppointment: vi.fn(),
  setJoined: vi.fn(),
}))
vi.mock('../movies/tmdb.js', () => ({ getMovie: vi.fn() }))

const URL_BASE = 'https://medvent.test/api/appointments'
const ID = '0123456789abcdef01234567'
const send = (method: 'POST' | 'PUT', body: unknown) =>
  new Request(URL_BASE, { method, body: typeof body === 'string' ? body : JSON.stringify(body) })
const del = (query: string) => DELETE(new Request(URL_BASE + query, { method: 'DELETE' }))

const dune = { id: 10, title: 'Dune' } as Movie
const appointment: Appointment = { id: ID, movieId: 10, movieTitle: 'Dune', cinema: 'Kino', date: '2099-12-20', time: '19:30', memberIds: ['m-anna'] }
const newVisit = { tmdbId: 10, cinema: 'Kino', date: '2099-12-20', time: '19:30', memberIds: ['m-anna'] }

describe('/api/appointments', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(currentMemberId).mockResolvedValue('m-anna')
    vi.mocked(listMembers).mockResolvedValue([{ id: 'm-anna', name: 'Anna' }, { id: 'm-ben', name: 'Ben' }])
    vi.mocked(listUpcoming).mockResolvedValue([appointment])
    vi.mocked(getMovie).mockResolvedValue(dune)
    vi.mocked(createAppointment).mockResolvedValue(appointment)
    vi.mocked(setJoined).mockResolvedValue(appointment)
    vi.mocked(removeAppointment).mockResolvedValue(true)
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('liefert die kommenden Kinotermine', async () => {
    const res = await GET()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ results: [appointment] })
  })

  it('plant einen Kinobesuch mit dem Titel von TMDB und hält das im Verlauf fest', async () => {
    const res = await POST(send('POST', { ...newVisit, movieTitle: 'Gefälscht' }))
    expect(res.status).toBe(200)
    expect(getMovie).toHaveBeenCalledWith('film', 10)
    expect(createAppointment).toHaveBeenCalledWith({ movieId: 10, movieTitle: 'Dune', cinema: 'Kino', date: '2099-12-20', time: '19:30', memberIds: ['m-anna'] })
    expect(logActivity).toHaveBeenCalledWith('m-anna', 'appointment_created', 'hat Dune im Kino am 20.12.2099 geplant')
  })

  it('lehnt Daten in der Vergangenheit und unbekannte Mitglieder ab', async () => {
    expect((await POST(send('POST', { ...newVisit, date: '2020-01-01' }))).status).toBe(400)
    const res = await POST(send('POST', { ...newVisit, memberIds: ['m-fremd'] }))
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'Unbekanntes Mitglied' })
    expect(createAppointment).not.toHaveBeenCalled()
  })

  it.each(['kein json', '{}', JSON.stringify({ ...newVisit, time: '25:00' }), JSON.stringify({ ...newVisit, memberIds: [] })])(
    'lehnt ungültige Eingaben beim Planen ab (%s)',
    async (body) => {
      expect((await POST(send('POST', body))).status).toBe(400)
      expect(createAppointment).not.toHaveBeenCalled()
    },
  )

  it('meldet 404, wenn TMDB den Film nicht kennt', async () => {
    vi.mocked(getMovie).mockResolvedValue(null)
    expect((await POST(send('POST', newVisit))).status).toBe(404)
    expect(createAppointment).not.toHaveBeenCalled()
  })

  it('trägt das eigene Profil ein und aus', async () => {
    expect((await PUT(send('PUT', { id: ID, joined: true }))).status).toBe(200)
    expect(setJoined).toHaveBeenCalledWith(ID, 'm-anna', true)
    vi.mocked(setJoined).mockResolvedValue(null)
    expect((await PUT(send('PUT', { id: ID, joined: false }))).status).toBe(404)
    expect((await PUT(send('PUT', { id: 'x', joined: true }))).status).toBe(400)
  })

  it('löscht einen Termin und prüft die ID', async () => {
    expect(await (await del(`?id=${ID}`)).json()).toEqual({ id: ID })
    expect(removeAppointment).toHaveBeenCalledWith(ID)
    expect((await del('?id=../x')).status).toBe(400)
    vi.mocked(removeAppointment).mockResolvedValue(false)
    expect((await del(`?id=${ID}`)).status).toBe(404)
  })

  it('verlangt zum Planen und Ein- und Austragen ein gewähltes Profil', async () => {
    vi.mocked(currentMemberId).mockResolvedValue(null)
    expect((await POST(send('POST', newVisit))).status).toBe(401)
    expect((await PUT(send('PUT', { id: ID, joined: true }))).status).toBe(401)
    expect(createAppointment).not.toHaveBeenCalled()
    expect(setJoined).not.toHaveBeenCalled()
  })

  it('meldet eine gestörte Datenbank mit 503 ohne Details', async () => {
    const failure = Object.assign(new Error('mongodb+srv://user:geheim@cluster'), { name: 'MongoServerSelectionError' })
    vi.mocked(listUpcoming).mockRejectedValue(failure)
    vi.mocked(removeAppointment).mockRejectedValue(failure)
    for (const res of [await GET(), await del(`?id=${ID}`)]) {
      expect(res.status).toBe(503)
      expect(await res.json()).toEqual({ error: 'Datenbank nicht erreichbar' })
    }
  })
})
