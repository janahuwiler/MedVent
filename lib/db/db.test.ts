// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { closeDb, connectDb } from './db.js'

describe('connectDb', () => {
  afterEach(async () => {
    vi.unstubAllEnvs()
    await closeDb()
  })

  it('bricht ohne MONGODB_URI mit verständlicher Meldung ab', async () => {
    vi.stubEnv('MONGODB_URI', '')
    vi.stubEnv('MONGODB_DB', 'medvent_test')
    await expect(connectDb()).rejects.toThrow('MONGODB_URI fehlt')
  })

  it('bricht ohne MONGODB_DB ab, statt eine Standard-Datenbank zu verwenden', async () => {
    vi.stubEnv('MONGODB_URI', 'mongodb://localhost:27017')
    vi.stubEnv('MONGODB_DB', '')
    await expect(connectDb()).rejects.toThrow('MONGODB_DB fehlt')
  })
})
