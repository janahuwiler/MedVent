// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { changePin, checkPin, countMembers, createMember, listMembers, removeMember } from '../lib/auth/members.js'
import { createToken } from '../lib/auth/token.js'
import { DELETE, GET, POST, PUT } from './members.js'

vi.mock('../lib/auth/members.js', () => ({
  changePin: vi.fn(),
  checkPin: vi.fn(),
  countMembers: vi.fn(),
  createMember: vi.fn(),
  listMembers: vi.fn(),
  removeMember: vi.fn(),
}))

const URL_BASE = 'https://medvent.test/api/members'
const ANNA = { id: 'm-anna', name: 'Anna' }
const BEN = { id: 'm-ben', name: 'Ben' }

/** Anfrage mit Sitzung: memberId = gewähltes Profil, null = nur Gruppen-Passwort */
async function request(method: string, memberId: string | null, { body, query = '' }: { body?: unknown; query?: string } = {}) {
  return new Request(URL_BASE + query, {
    method,
    headers: { cookie: `medvent_session=${await createToken(memberId)}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

describe('/api/members', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubEnv('SESSION_SECRET', 'test-secret')
    vi.stubEnv('APP_PASSWORD', 'familie')
    vi.mocked(listMembers).mockResolvedValue([ANNA, BEN])
    vi.mocked(countMembers).mockResolvedValue(2)
    vi.mocked(createMember).mockResolvedValue(BEN)
    vi.mocked(removeMember).mockResolvedValue(true)
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => vi.unstubAllEnvs())

  it('listet die Mitglieder für die Profilauswahl', async () => {
    const res = await GET()
    expect(await res.json()).toEqual({ results: [ANNA, BEN] })
    expect(res.headers.get('Cache-Control')).toBe('no-store')
  })

  describe('hinzufügen', () => {
    it('fügt mit gewähltem Profil ein Mitglied hinzu', async () => {
      const res = await POST(await request('POST', 'm-anna', { body: { name: '  Ben ', pin: '4321' } }))
      expect(await res.json()).toEqual(BEN)
      expect(createMember).toHaveBeenCalledWith('Ben', '4321')
    })

    it('erlaubt das erste Profil direkt nach dem Gruppen-Passwort', async () => {
      vi.mocked(countMembers).mockResolvedValue(0)
      expect((await POST(await request('POST', null, { body: { name: 'Anna', pin: '1234' } }))).status).toBe(200)
    })

    it('verlangt sonst ein gewähltes Profil', async () => {
      const res = await POST(await request('POST', null, { body: { name: 'Eve', pin: '1234' } }))
      expect(res.status).toBe(403)
      expect(createMember).not.toHaveBeenCalled()
    })

    it('meldet einen vergebenen Namen', async () => {
      vi.mocked(createMember).mockResolvedValue(null)
      const res = await POST(await request('POST', 'm-anna', { body: { name: 'Ben', pin: '1234' } }))
      expect(res.status).toBe(409)
      expect(await res.json()).toEqual({ error: 'Der Name «Ben» ist bereits vergeben' })
    })

    it('prüft Name und PIN', async () => {
      const tooLong = await POST(await request('POST', 'm-anna', { body: { name: 'x'.repeat(31), pin: '1234' } }))
      expect(await tooLong.json()).toEqual({ error: 'Name ist länger als 30 Zeichen' })
      const badPin = await POST(await request('POST', 'm-anna', { body: { name: 'Ben', pin: '123' } }))
      expect(badPin.status).toBe(400)
    })
  })

  describe('eigenen PIN ändern', () => {
    const change = async (memberId: string | null) =>
      PUT(await request('PUT', memberId, { body: { currentPin: '1234', newPin: '9999' } }))

    it('ändert den PIN, wenn der bisherige stimmt', async () => {
      vi.mocked(checkPin).mockResolvedValue({ result: 'ok', member: ANNA })
      expect(await (await change('m-anna')).json()).toEqual({ ok: true })
      expect(checkPin).toHaveBeenCalledWith('m-anna', '1234')
      expect(changePin).toHaveBeenCalledWith('m-anna', '9999')
    })

    it('lehnt einen falschen bisherigen PIN ab', async () => {
      vi.mocked(checkPin).mockResolvedValue({ result: 'wrong', attemptsLeft: 4 })
      const res = await change('m-anna')
      expect(await res.json()).toEqual({ error: 'Der bisherige PIN stimmt nicht' })
      expect(changePin).not.toHaveBeenCalled()
    })

    it('meldet eine Sperre und ein entferntes Profil', async () => {
      vi.mocked(checkPin).mockResolvedValue({ result: 'locked', until: new Date() })
      expect((await change('m-anna')).status).toBe(429)
      vi.mocked(checkPin).mockResolvedValue({ result: 'unknown' })
      expect((await change('m-anna')).status).toBe(404)
    })

    it('verlangt ein gewähltes Profil', async () => {
      expect((await change(null)).status).toBe(403)
    })
  })

  describe('entfernen', () => {
    it('entfernt ein anderes Mitglied', async () => {
      const res = await DELETE(await request('DELETE', 'm-anna', { query: '?id=m-ben' }))
      expect(await res.json()).toEqual({ id: 'm-ben' })
      expect(removeMember).toHaveBeenCalledWith('m-ben')
    })

    it('entfernt nie das eigene Profil', async () => {
      const res = await DELETE(await request('DELETE', 'm-anna', { query: '?id=m-anna' }))
      expect(res.status).toBe(400)
      expect(removeMember).not.toHaveBeenCalled()
    })

    it('meldet ein unbekanntes Profil, eine fehlende ID und ein fehlendes Profil', async () => {
      vi.mocked(removeMember).mockResolvedValue(false)
      expect((await DELETE(await request('DELETE', 'm-anna', { query: '?id=x' }))).status).toBe(404)
      expect((await DELETE(await request('DELETE', 'm-anna'))).status).toBe(400)
      expect((await DELETE(await request('DELETE', null, { query: '?id=m-ben' }))).status).toBe(403)
    })
  })

  it('meldet einen Datenbankfehler', async () => {
    vi.mocked(listMembers).mockRejectedValue(Object.assign(new Error('down'), { name: 'MongoNetworkError' }))
    expect((await GET()).status).toBe(503)
  })
})
