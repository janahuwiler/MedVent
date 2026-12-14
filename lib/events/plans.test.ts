// @vitest-environment node
import type { Db } from 'mongodb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TmEvent } from '../../shared/media.js'
import { connectDb } from '../db/db.js'
import { listPlans, planConcert, removePlan, setJoined } from './plans.js'

vi.mock('../db/db.js', () => ({ connectDb: vi.fn() }))

const cursor = { sort: vi.fn().mockReturnThis(), toArray: vi.fn() }
const collection = { find: vi.fn(() => cursor), findOneAndUpdate: vi.fn(), deleteOne: vi.fn() }
const db = { collection: vi.fn(() => collection) }
const event = { id: 'e1', title: 'Konzert', date: '2026-12-20', time: '20:00:00' } as TmEvent
const doc = { tmEventId: 'e1', event, memberIds: ['m-anna'], createdAt: new Date() }
const plan = { id: 'e1', event, memberIds: ['m-anna'] }

describe('Konzert-Planer', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(connectDb).mockResolvedValue(db as unknown as Db)
  })

  it('liefert Konzerte ab heute und ohne Datum, das nächste zuerst', async () => {
    cursor.toArray.mockResolvedValue([doc])
    expect(await listPlans('2026-12-14')).toEqual([plan])
    expect(db.collection).toHaveBeenCalledWith('concertPlans')
    expect(collection.find).toHaveBeenCalledWith({ $or: [{ 'event.date': { $gte: '2026-12-14' } }, { 'event.date': '' }] })
    expect(cursor.sort).toHaveBeenCalledWith({ 'event.date': 1, 'event.time': 1 })
  })

  it('legt einen neuen Plan an oder trägt beim bestehenden ein, ohne Doppelte', async () => {
    collection.findOneAndUpdate.mockResolvedValue({ value: doc, lastErrorObject: { updatedExisting: false } })
    expect(await planConcert('m-anna', event)).toEqual({ plan, created: true })
    expect(collection.findOneAndUpdate).toHaveBeenCalledWith(
      { tmEventId: 'e1' },
      { $set: { event }, $addToSet: { memberIds: 'm-anna' }, $setOnInsert: { createdAt: expect.any(Date) } },
      { upsert: true, returnDocument: 'after', includeResultMetadata: true },
    )

    collection.findOneAndUpdate.mockResolvedValue({ value: doc, lastErrorObject: { updatedExisting: true } })
    expect((await planConcert('m-anna', event)).created).toBe(false)
  })

  it('trägt ein und aus', async () => {
    collection.findOneAndUpdate.mockResolvedValue(doc)
    expect(await setJoined('e1', 'm-ben', true)).toEqual(plan)
    expect(collection.findOneAndUpdate).toHaveBeenCalledWith({ tmEventId: 'e1' }, { $addToSet: { memberIds: 'm-ben' } }, { returnDocument: 'after' })
    await setJoined('e1', 'm-ben', false)
    expect(collection.findOneAndUpdate).toHaveBeenLastCalledWith({ tmEventId: 'e1' }, { $pull: { memberIds: 'm-ben' } }, { returnDocument: 'after' })
  })

  it('meldet null bzw. false, wenn es den Plan nicht gibt', async () => {
    collection.findOneAndUpdate.mockResolvedValue(null)
    collection.deleteOne.mockResolvedValue({ deletedCount: 0 })
    expect(await setJoined('e9', 'm-ben', true)).toBeNull()
    expect(await removePlan('e9')).toBe(false)
  })

  it('löscht einen Plan', async () => {
    collection.deleteOne.mockResolvedValue({ deletedCount: 1 })
    expect(await removePlan('e1')).toBe(true)
    expect(collection.deleteOne).toHaveBeenCalledWith({ tmEventId: 'e1' })
  })
})
