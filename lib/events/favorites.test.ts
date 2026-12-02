// @vitest-environment node
import type { Db } from 'mongodb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TmEvent } from '../../shared/media.js'
import { connectDb } from '../db/db.js'
import { addFavorite, listFavorites, removeFavorite } from './favorites.js'

vi.mock('../db/db.js', () => ({ connectDb: vi.fn() }))

const cursor = { sort: vi.fn().mockReturnThis(), toArray: vi.fn() }
const collection = { find: vi.fn(() => cursor), updateOne: vi.fn(), deleteOne: vi.fn() }
const db = { collection: vi.fn(() => collection) }
const event = { id: 'e1', title: 'Konzert' } as TmEvent

describe('Event-Favoriten', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(connectDb).mockResolvedValue(db as unknown as Db)
  })

  it('liefert nur die eigenen gespeicherten Events, nach Datum sortiert', async () => {
    cursor.toArray.mockResolvedValue([{ tmEventId: 'e1', event }])
    expect(await listFavorites('m-anna')).toEqual([event])
    expect(db.collection).toHaveBeenCalledWith('eventFavorites')
    expect(collection.find).toHaveBeenCalledWith({ memberId: 'm-anna', event: { $exists: true } })
    expect(cursor.sort).toHaveBeenCalledWith({ 'event.date': 1 })
  })

  it('speichert für das Mitglied eine Kopie des Events', async () => {
    await addFavorite('m-anna', event)
    expect(collection.updateOne).toHaveBeenCalledWith(
      { memberId: 'm-anna', tmEventId: 'e1' },
      { $set: { event, addedAt: expect.any(Date) } },
      { upsert: true },
    )
  })

  it('entfernt nur das eigene Event', async () => {
    await removeFavorite('m-anna', 'e1')
    expect(collection.deleteOne).toHaveBeenCalledWith({ memberId: 'm-anna', tmEventId: 'e1' })
  })
})
