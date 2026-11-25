// @vitest-environment node
import type { Db } from 'mongodb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { connectDb } from '../db/db.js'
import { addFavorite, listFavoriteIds, removeFavorite } from './favorites.js'

vi.mock('../db/db.js', () => ({ connectDb: vi.fn() }))

const cursor = { sort: vi.fn().mockReturnThis(), toArray: vi.fn() }
const collection = { find: vi.fn(() => cursor), updateOne: vi.fn(), deleteOne: vi.fn() }
const db = { collection: vi.fn(() => collection) }

describe('Event-Favoriten', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(connectDb).mockResolvedValue(db as unknown as Db)
  })

  it('liefert die IDs, zuletzt gemerkte zuerst', async () => {
    cursor.toArray.mockResolvedValue([{ tmEventId: 'e2' }, { tmEventId: 'e1' }])
    expect(await listFavoriteIds()).toEqual(['e2', 'e1'])
    expect(db.collection).toHaveBeenCalledWith('eventFavorites')
    expect(cursor.sort).toHaveBeenCalledWith({ addedAt: -1 })
  })

  it('merkt ein Event, ohne einen bestehenden Eintrag zu ändern', async () => {
    await addFavorite('e1')
    expect(collection.updateOne).toHaveBeenCalledWith(
      { tmEventId: 'e1' },
      { $setOnInsert: { addedAt: expect.any(Date) } },
      { upsert: true },
    )
  })

  it('entfernt ein Event', async () => {
    await removeFavorite('e1')
    expect(collection.deleteOne).toHaveBeenCalledWith({ tmEventId: 'e1' })
  })
})
