// @vitest-environment node
import { type Db, ObjectId } from 'mongodb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { connectDb } from '../db/db.js'
import { listRecent, logActivity } from './activities.js'

vi.mock('../db/db.js', () => ({ connectDb: vi.fn() }))

const cursor = { sort: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(), toArray: vi.fn() }
const collection = { find: vi.fn(() => cursor), insertOne: vi.fn() }
const db = { collection: vi.fn(() => collection) }

describe('Aktivitäten', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(connectDb).mockResolvedValue(db as unknown as Db)
  })

  it('hält eine Aktivität mit Zeitpunkt fest', async () => {
    await logActivity('m-anna', 'movie_vote_up', 'hat für Dune gestimmt')
    expect(db.collection).toHaveBeenCalledWith('activities')
    expect(collection.insertOne).toHaveBeenCalledWith({
      type: 'movie_vote_up',
      memberId: 'm-anna',
      text: 'hat für Dune gestimmt',
      createdAt: expect.any(Date),
    })
  })

  it('wirft nie: eine gestörte Datenbank blockiert die eigentliche Aktion nicht', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    collection.insertOne.mockRejectedValueOnce(new Error('Document failed validation'))
    await expect(logActivity('m-anna', 'movie_vote_up', 'x')).resolves.toBeUndefined()
    expect(log).toHaveBeenCalled()
  })

  it('zeigt gemeinsame Aktivitäten aller, aber Favoriten nur der Person selbst', async () => {
    cursor.toArray.mockResolvedValue([])
    await listRecent('m-anna')
    const [filter] = collection.find.mock.calls[0] as unknown as [{ $or: [{ type: { $in: string[] } }, { memberId: string }] }]
    expect(filter.$or[1]).toEqual({ memberId: 'm-anna' })
    expect(filter.$or[0].type.$in).toEqual(expect.arrayContaining(['movie_watchlist', 'movie_vote_up', 'movie_vote_down', 'appointment_created', 'event_planned']))
    for (const privateType of ['movie_favorite', 'event_favorite', 'artist_favorite']) expect(filter.$or[0].type.$in).not.toContain(privateType)
  })

  it('liefert die neuesten zuerst, begrenzt und für den Browser aufbereitet', async () => {
    const _id = new ObjectId()
    const createdAt = new Date('2026-12-15T10:00:00Z')
    cursor.toArray.mockResolvedValue([{ _id, type: 'movie_vote_up', memberId: 'm-ben', text: 'hat für Dune gestimmt', createdAt }])
    expect(await listRecent('m-anna', 3)).toEqual([
      { id: _id.toHexString(), type: 'movie_vote_up', memberId: 'm-ben', text: 'hat für Dune gestimmt', createdAt: '2026-12-15T10:00:00.000Z' },
    ])
    expect(cursor.sort).toHaveBeenCalledWith({ createdAt: -1 })
    expect(cursor.limit).toHaveBeenCalledWith(3)
  })
})
