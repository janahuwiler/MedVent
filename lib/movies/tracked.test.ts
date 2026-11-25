// @vitest-environment node
import type { Db } from 'mongodb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Movie } from '../../shared/media.js'
import { connectDb } from '../db/db.js'
import { addToList, listTracked, removeFromList } from './tracked.js'

vi.mock('../db/db.js', () => ({ connectDb: vi.fn() }))

const cursor = { sort: vi.fn().mockReturnThis(), toArray: vi.fn() }
const collection = { find: vi.fn(() => cursor), updateOne: vi.fn() }
const db = { collection: vi.fn(() => collection) }
const movie = { id: 10, type: 'film', title: 'Dune' } as Movie

describe('Favoriten und Watchlist', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(connectDb).mockResolvedValue(db as unknown as Db)
  })

  it('liefert die gemerkten Filme ohne interne Felder, zuletzt geänderte zuerst', async () => {
    cursor.toArray.mockResolvedValue([{ tmdbId: 10, movie, isFavorite: true, isWatchlist: false, votes: { m1: 'up' } }])
    expect(await listTracked()).toEqual([{ movie, isFavorite: true, isWatchlist: false }])
    expect(db.collection).toHaveBeenCalledWith('movies')
    expect(cursor.sort).toHaveBeenCalledWith({ updatedAt: -1 })
  })

  it.each([
    ['favorite', 'isFavorite', 'isWatchlist'],
    ['watchlist', 'isWatchlist', 'isFavorite'],
  ] as const)('setzt einen Film auf die Liste %s, ohne die andere zu ändern', async (list, field, other) => {
    await addToList(movie, list)
    expect(collection.updateOne).toHaveBeenCalledWith(
      { tmdbId: 10, type: 'film' },
      {
        $set: { movie, [field]: true, updatedAt: expect.any(Date) },
        $setOnInsert: { [other]: false, votes: {} },
      },
      { upsert: true },
    )
  })

  it('nimmt einen Film von der Liste und legt dabei nichts Neues an', async () => {
    await removeFromList(10, 'serie', 'watchlist')
    expect(collection.updateOne).toHaveBeenCalledWith(
      { tmdbId: 10, type: 'serie' },
      { $set: { isWatchlist: false, updatedAt: expect.any(Date) } },
    )
  })
})
