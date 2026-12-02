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

  it('liefert eigene Favoriten und die gemeinsame Watchlist ohne interne Felder, zuletzt geänderte zuerst', async () => {
    cursor.toArray.mockResolvedValue([
      { tmdbId: 10, movie, favoriteOf: ['m-anna', 'm-ben'], isWatchlist: false, votes: { m1: 'up' } },
      { tmdbId: 11, movie, favoriteOf: ['m-ben'], isWatchlist: true, votes: {} },
      { tmdbId: 12, movie, isFavorite: true, isWatchlist: true, votes: {} }, // noch nicht umgestellt
    ])
    expect(await listTracked('m-anna')).toEqual([
      { movie, isFavorite: true, isWatchlist: false },
      { movie, isFavorite: false, isWatchlist: true },
      { movie, isFavorite: false, isWatchlist: true },
    ])
    expect(db.collection).toHaveBeenCalledWith('movies')
    expect(collection.find).toHaveBeenCalledWith({
      movie: { $exists: true },
      $or: [{ favoriteOf: 'm-anna' }, { isWatchlist: true }],
    })
    expect(cursor.sort).toHaveBeenCalledWith({ updatedAt: -1 })
  })

  it('merkt einen Favoriten nur für das eigene Profil', async () => {
    await addToList(movie, 'favorite', 'm-anna')
    expect(collection.updateOne).toHaveBeenCalledWith(
      { tmdbId: 10, type: 'film' },
      {
        $addToSet: { favoriteOf: 'm-anna' },
        $set: { movie, updatedAt: expect.any(Date) },
        $setOnInsert: { isWatchlist: false, votes: {} },
      },
      { upsert: true },
    )
  })

  it('setzt einen Film auf die gemeinsame Watchlist, ohne Favoriten zu ändern', async () => {
    await addToList(movie, 'watchlist', 'm-anna')
    expect(collection.updateOne).toHaveBeenCalledWith(
      { tmdbId: 10, type: 'film' },
      {
        $set: { isWatchlist: true, movie, updatedAt: expect.any(Date) },
        $setOnInsert: { favoriteOf: [], votes: {} },
      },
      { upsert: true },
    )
  })

  it('entfernt nur den eigenen Favoriten und legt dabei nichts Neues an', async () => {
    await removeFromList(10, 'film', 'favorite', 'm-anna')
    expect(collection.updateOne).toHaveBeenCalledWith(
      { tmdbId: 10, type: 'film' },
      { $pull: { favoriteOf: 'm-anna' }, $set: { updatedAt: expect.any(Date) } },
    )
  })

  it('nimmt einen Film von der gemeinsamen Watchlist', async () => {
    await removeFromList(10, 'serie', 'watchlist', 'm-anna')
    expect(collection.updateOne).toHaveBeenCalledWith(
      { tmdbId: 10, type: 'serie' },
      { $set: { isWatchlist: false, updatedAt: expect.any(Date) } },
    )
  })
})
