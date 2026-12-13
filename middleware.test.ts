// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createToken } from './lib/auth/token.js'
import middleware from './middleware.js'

/** Anfrage an path; memberId undefined = ohne Cookie, null = nur gemeinsames Passwort */
async function call(path: string, memberId?: string | null) {
  const headers = new Headers()
  if (memberId !== undefined) headers.set('cookie', `medvent_session=${await createToken(memberId)}`)
  return middleware(new Request(`https://medvent.test${path}`, { headers }))
}

/** next() von Vercel: Anfrage geht weiter an die Function */
const passed = (res: Response) => res.headers.get('x-middleware-next') === '1'

describe('Middleware', () => {
  beforeEach(() => {
    vi.stubEnv('SESSION_SECRET', 'test-secret')
    vi.stubEnv('APP_PASSWORD', 'familie')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => vi.unstubAllEnvs())

  it('lässt Healthcheck und Anmeldung ohne Cookie durch', async () => {
    expect(passed(await call('/api/health'))).toBe(true)
    expect(passed(await call('/api/session'))).toBe(true)
  })

  it('sperrt die Daten ohne Anmeldung, auch zwischengespeicherte', async () => {
    const res = await call('/api/tmdb?q=dune')
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'Anmeldung erforderlich' })
    expect(res.headers.get('Cache-Control')).toBe('no-store')
  })

  it('zeigt die Mitglieder schon nach dem gemeinsamen Passwort, die übrigen Daten erst mit Profil', async () => {
    expect(passed(await call('/api/members', null))).toBe(true)
    const res = await call('/api/movies', null)
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'Bitte zuerst ein Profil wählen' })
  })

  it('lässt mit gewähltem Profil alles durch', async () => {
    for (const path of ['/api/movies', '/api/tmdb?q=dune', '/api/members', '/api/tour-radar/']) {
      expect(passed(await call(path, 'm-anna'))).toBe(true)
    }
  })

  it('prüft die intern weitergeleitete Adresse gleich wie die ursprüngliche', async () => {
    expect(passed(await call('/api/[route]?route=session'))).toBe(true)
    expect((await call('/api/%5Broute%5D?route=movies')).status).toBe(401)
    expect((await call('/api/[route]?route=members', null)).status).not.toBe(401)
  })

  it('weist eingeschleuste oder ungültige Endpunkt-Namen ab', async () => {
    // sonst würde z. B. die freie Anmeldung zu geschützten Daten weitergeleitet
    for (const path of ['/api/session?route=movies', '/api/[route]?route=session&route=movies', '/api/a/b', '/api/']) {
      const res = await call(path)
      expect(res.status).toBe(404)
      expect(passed(res)).toBe(false)
    }
  })

  it('weist ein gefälschtes Cookie ab', async () => {
    const res = await middleware(
      new Request('https://medvent.test/api/movies', { headers: { cookie: 'medvent_session=abc.def' } }),
    )
    expect(res.status).toBe(401)
  })

  it('sperrt alles, wenn die Anmeldung nicht eingerichtet ist', async () => {
    vi.stubEnv('SESSION_SECRET', '')
    expect((await call('/api/movies')).status).toBe(401)
    const withCookie = await middleware(
      new Request('https://medvent.test/api/movies', { headers: { cookie: 'medvent_session=abc.def' } }),
    )
    expect(withCookie.status).toBe(500)
  })
})
