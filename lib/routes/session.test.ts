// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { checkPin, getMember } from '../auth/members.js'
import { createToken, readToken } from '../auth/token.js'
import { DELETE, GET, POST, PUT, WRONG_PASSWORD_DELAY_MS } from './session.js'

vi.mock('../auth/members.js', () => ({ checkPin: vi.fn(), getMember: vi.fn() }))

const URL_BASE = 'https://medvent.test/api/session'
const ANNA = { id: 'm-anna', name: 'Anna' }

/** Anfrage, optional mit Sitzungs-Cookie */
async function request(method: string, { memberId, body, query = '' }: { memberId?: string | null; body?: unknown; query?: string } = {}) {
  const headers = new Headers()
  if (memberId !== undefined) headers.set('cookie', `medvent_session=${await createToken(memberId)}`)
  return new Request(URL_BASE + query, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
}

/** Profil im neu gesetzten Cookie; undefined = kein Cookie gesetzt */
async function cookieMember(res: Response) {
  const cookie = res.headers.get('Set-Cookie')
  if (!cookie) return undefined
  const value = decodeURIComponent(cookie.split(';')[0].split('=')[1])
  return value ? (await readToken(value))?.memberId : 'gelöscht'
}

describe('/api/session', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubEnv('SESSION_SECRET', 'test-secret')
    vi.stubEnv('APP_PASSWORD', 'familie')
    vi.mocked(getMember).mockResolvedValue(ANNA)
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.useRealTimers()
  })

  describe('GET', () => {
    it('meldet ohne Cookie: kein Zugang', async () => {
      const res = await GET(await request('GET'))
      expect(await res.json()).toEqual({ access: false, member: null })
      expect(res.headers.get('Cache-Control')).toBe('private, no-store')
    })

    it('meldet Zugang ohne Profil', async () => {
      expect(await (await GET(await request('GET', { memberId: null }))).json()).toEqual({ access: true, member: null })
    })

    it('meldet das gewählte Profil', async () => {
      expect(await (await GET(await request('GET', { memberId: 'm-anna' }))).json()).toEqual({ access: true, member: ANNA })
    })

    it('führt zurück zur Profilauswahl, wenn das Profil entfernt wurde', async () => {
      vi.mocked(getMember).mockResolvedValue(null)
      const res = await GET(await request('GET', { memberId: 'm-weg' }))
      expect(await res.json()).toEqual({ access: true, member: null })
      expect(await cookieMember(res)).toBeNull()
    })
  })

  describe('POST (gemeinsames Passwort)', () => {
    it('gibt mit dem richtigen Passwort Zugang, noch ohne Profil', async () => {
      const res = await POST(await request('POST', { body: { password: 'familie' } }))
      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({ access: true, member: null })
      expect(await cookieMember(res)).toBeNull()
    })

    it('lehnt ein falsches Passwort verzögert ab und setzt kein Cookie', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout'] })
      const pending = POST(await request('POST', { body: { password: 'falsch' } }))
      await vi.advanceTimersByTimeAsync(WRONG_PASSWORD_DELAY_MS)
      const res = await pending
      expect(res.status).toBe(401)
      expect(await res.json()).toEqual({ error: 'Falsches Passwort' })
      expect(res.headers.get('Set-Cookie')).toBeNull()
    })

    it('verlangt ein Passwort', async () => {
      expect((await POST(await request('POST', { body: {} }))).status).toBe(400)
    })
  })

  describe('PUT (Profil wählen)', () => {
    const select = async (memberId?: string | null) =>
      PUT(await request('PUT', { memberId, body: { memberId: 'm-anna', pin: '1234' } }))

    it('wählt das Profil mit dem richtigen PIN', async () => {
      vi.mocked(checkPin).mockResolvedValue({ result: 'ok', member: ANNA })
      const res = await select(null)
      expect(await res.json()).toEqual({ access: true, member: ANNA })
      expect(await cookieMember(res)).toBe('m-anna')
      expect(checkPin).toHaveBeenCalledWith('m-anna', '1234')
    })

    it('verlangt zuerst das gemeinsame Passwort', async () => {
      const res = await select(undefined)
      expect(res.status).toBe(401)
      expect(checkPin).not.toHaveBeenCalled()
    })

    it('meldet einen falschen PIN mit den verbleibenden Versuchen', async () => {
      vi.mocked(checkPin).mockResolvedValue({ result: 'wrong', attemptsLeft: 3 })
      const res = await select(null)
      expect(res.status).toBe(401)
      expect(await res.json()).toEqual({ error: 'Falscher PIN. Noch 3 Versuche.' })
      expect(res.headers.get('Set-Cookie')).toBeNull()
    })

    it('meldet ein gesperrtes Profil', async () => {
      vi.mocked(checkPin).mockResolvedValue({ result: 'locked', until: new Date(Date.now() + 10 * 60_000) })
      const res = await select(null)
      expect(res.status).toBe(429)
      expect(((await res.json()) as { error: string }).error).toMatch(/in 10 Minuten/)
    })

    it('meldet ein unbekanntes Profil', async () => {
      vi.mocked(checkPin).mockResolvedValue({ result: 'unknown' })
      expect((await select(null)).status).toBe(404)
    })

    it('prüft das Format von Profil und PIN', async () => {
      const res = await PUT(await request('PUT', { memberId: null, body: { memberId: 'm-anna', pin: '12a4' } }))
      expect(res.status).toBe(400)
      expect(await res.json()).toEqual({ error: 'Der PIN besteht aus 4 Ziffern' })
    })
  })

  describe('DELETE', () => {
    it('verlässt das Profil, der Zugang bleibt', async () => {
      const res = await DELETE(await request('DELETE', { memberId: 'm-anna' }))
      expect(await res.json()).toEqual({ access: true, member: null })
      expect(await cookieMember(res)).toBeNull()
    })

    it('meldet ganz ab', async () => {
      const res = await DELETE(await request('DELETE', { memberId: 'm-anna', query: '?scope=all' }))
      expect(await res.json()).toEqual({ access: false, member: null })
      expect(await cookieMember(res)).toBe('gelöscht')
    })
  })
})
