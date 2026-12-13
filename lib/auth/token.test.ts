// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearSessionCookie, createToken, readSession, readToken, SESSION_MAX_AGE, sessionCookie } from './token.js'

const DAY_MS = 24 * 60 * 60 * 1000

describe('Sitzungs-Token', () => {
  beforeEach(() => {
    vi.stubEnv('SESSION_SECRET', 'test-secret')
    vi.stubEnv('APP_PASSWORD', 'familie')
  })
  afterEach(() => vi.unstubAllEnvs())

  it('liest ein eigenes Token mit Profil wieder', async () => {
    const token = await createToken('m-anna')
    expect(await readToken(token)).toEqual({ memberId: 'm-anna', issuedAt: expect.any(Number) })
  })

  it('kennt Zugang ohne Profil', async () => {
    expect((await readToken(await createToken(null)))?.memberId).toBeNull()
  })

  it('weist ein verändertes Token ab, z. B. mit fremdem Profil', async () => {
    const [, signature] = (await createToken('m-anna')).split('.')
    const forged = Buffer.from(JSON.stringify({ memberId: 'm-ben', issuedAt: Date.now() / 1000 })).toString('base64url')
    expect(await readToken(`${forged}.${signature}`)).toBeNull()
  })

  it('weist leere und unvollständige Tokens ab', async () => {
    for (const token of [null, '', 'abc', 'a.b.c', '.x']) expect(await readToken(token)).toBeNull()
  })

  it('läuft nach 180 Tagen ab', async () => {
    const issued = Date.now()
    const token = await createToken('m-anna', issued)
    expect(await readToken(token, issued + 179 * DAY_MS)).not.toBeNull()
    expect(await readToken(token, issued + 181 * DAY_MS)).toBeNull()
  })

  it('wird ungültig, wenn das gemeinsame Passwort geändert wird', async () => {
    const token = await createToken('m-anna')
    vi.stubEnv('APP_PASSWORD', 'neues-passwort')
    expect(await readToken(token)).toBeNull()
  })

  it('verlangt SESSION_SECRET und APP_PASSWORD', async () => {
    vi.stubEnv('SESSION_SECRET', '')
    await expect(createToken(null)).rejects.toThrow(/SESSION_SECRET/)
  })

  it('setzt das Cookie HttpOnly für /api und liest es aus der Anfrage', async () => {
    const request = new Request('https://medvent.test/api/session')
    const cookie = await sessionCookie(request, 'm-anna')
    expect(cookie).toMatch(/^medvent_session=.+; Path=\/api; HttpOnly; SameSite=Lax; Max-Age=\d+; Secure$/)
    expect(cookie).toContain(`Max-Age=${SESSION_MAX_AGE}`)

    const withCookie = new Request(request, { headers: { cookie: cookie.split(';')[0] } })
    expect((await readSession(withCookie))?.memberId).toBe('m-anna')
    expect(clearSessionCookie(request)).toMatch(/^medvent_session=; .*Max-Age=0/)
  })
})
