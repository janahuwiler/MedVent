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

  it('liefert nur die eigenen gespeicherten Künstler alphabetisch', async () => {
    cursor.toArray.mockResolvedValue([{ spotifyArtistId: 'a1', artist }])
    expect(await listFavorites('m-anna')).toEqual([artist])
    expect(db.collection).toHaveBeenCalledWith('artistFavorites')
    expect(collection.find).toHaveBeenCalledWith({ memberId: 'm-anna' })
    expect(cursor.sort).toHaveBeenCalledWith({ 'artist.name': 1 })
  })

  it('speichert für das Mitglied eine Kopie des Künstlers', async () => {
    await addFavorite('m-anna', artist)
    expect(collection.updateOne).toHaveBeenCalledWith(
      { memberId: 'm-anna', spotifyArtistId: 'a1' },
      { $set: { artist, addedAt: expect.any(Date) } },
      { upsert: true },
    )
  })

  it('entfernt nur den eigenen Künstler', async () => {
    await removeFavorite('m-anna', 'a1')
    expect(collection.deleteOne).toHaveBeenCalledWith({ memberId: 'm-anna', spotifyArtistId: 'a1' })
  })
})
