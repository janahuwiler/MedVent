// @vitest-environment node
import type { Db } from 'mongodb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SpotifyArtist } from '../../shared/media.js'
import { connectDb } from '../db/db.js'
import { addFavorite, listFavorites, removeFavorite } from './favorites.js'

vi.mock('../db/db.js', () => ({ connectDb: vi.fn() }))

const cursor = { sort: vi.fn().mockReturnThis(), toArray: vi.fn() }
const collection = { find: vi.fn(() => cursor), updateOne: vi.fn(), deleteOne: vi.fn() }
const db = { collection: vi.fn(() => collection) }
const artist: SpotifyArtist = { id: 'a1', name: 'Coldplay', imageUrl: null, url: '' }

describe('Künstler-Favoriten', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(connectDb).mockResolvedValue(db as unknown as Db)
  })

  it('liefert die gespeicherten Künstler alphabetisch', async () => {
    cursor.toArray.mockResolvedValue([{ spotifyArtistId: 'a1', artist }])
    expect(await listFavorites()).toEqual([artist])
    expect(db.collection).toHaveBeenCalledWith('artistFavorites')
    expect(cursor.sort).toHaveBeenCalledWith({ 'artist.name': 1 })
  })

  it('speichert eine Kopie des Künstlers', async () => {
    await addFavorite(artist)
    expect(collection.updateOne).toHaveBeenCalledWith(
      { spotifyArtistId: 'a1' },
      { $set: { artist, addedAt: expect.any(Date) } },
      { upsert: true },
    )
  })

  it('entfernt einen Künstler', async () => {
    await removeFavorite('a1')
    expect(collection.deleteOne).toHaveBeenCalledWith({ spotifyArtistId: 'a1' })
  })
})
