// @vitest-environment node
import type { Db } from 'mongodb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { connectDb } from '../lib/db/db.js'
import { GET } from './health.js'

vi.mock('../lib/db/db.js', () => ({ connectDb: vi.fn() }))

describe('GET /api/health', () => {
  beforeEach(() => {
    vi.mocked(connectDb).mockReset()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('meldet ok und den Datenbanknamen, wenn der Ping klappt', async () => {
    const db = { databaseName: 'medvent_test', command: vi.fn().mockResolvedValue({ ok: 1 }) }
    vi.mocked(connectDb).mockResolvedValue(db as unknown as Db)

    const res = await GET()

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ status: 'ok', database: 'medvent_test' })
    expect(db.command).toHaveBeenCalledWith({ ping: 1 })
  })

  it('antwortet mit 503 ohne Fehlerdetails, wenn die Datenbank nicht erreichbar ist', async () => {
    vi.mocked(connectDb).mockRejectedValue(new Error('bad auth: mongodb+srv://user:geheim@cluster'))

    const res = await GET()
    const body = await res.json()

    expect(res.status).toBe(503)
    expect(body).toEqual({ status: 'error', message: 'Datenbank nicht erreichbar' })
    expect(JSON.stringify(body)).not.toContain('geheim')
  })
})
