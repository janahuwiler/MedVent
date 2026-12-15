// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GET as healthGet } from './routes/health.js'
import { handleApi } from './router.js'

vi.mock('./routes/health.js', () => ({ GET: vi.fn(async () => Response.json({ ok: true })) }))

const call = (path: string, method = 'GET') => handleApi(new Request(`https://medvent.test${path}`, { method }))

describe('Router (eine Function für alle Endpunkte)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it('gibt eine Anfrage an den passenden Endpunkt weiter, auch über die weitergeleitete Adresse von Vercel', async () => {
    expect(await (await call('/api/health')).json()).toEqual({ ok: true })
    expect(await (await call('/api/[route]?route=health')).json()).toEqual({ ok: true })
    expect(healthGet).toHaveBeenCalledTimes(2)
  })

  it('meldet unbekannte Endpunkte mit 404, auch Namen wie «constructor» aus dem Prototyp', async () => {
    for (const path of ['/api/gibtsnicht', '/api/constructor', '/api/[route]?route=health&route=members']) {
      const res = await call(path)
      expect(res.status).toBe(404)
      expect(res.headers.get('Cache-Control')).toBe('no-store')
    }
    expect(healthGet).not.toHaveBeenCalled()
  })

  it('meldet eine nicht erlaubte Methode mit 405 und nennt die erlaubten', async () => {
    // activities (echt, nicht gemockt) kennt nur GET
    const res = await call('/api/activities', 'DELETE')
    expect(res.status).toBe(405)
    expect(res.headers.get('Allow')).toBe('GET')
    expect(await res.json()).toEqual({ error: 'Methode nicht erlaubt' })
  })
})
