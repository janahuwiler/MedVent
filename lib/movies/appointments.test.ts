// @vitest-environment node
import { type Db, ObjectId } from 'mongodb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { connectDb } from '../db/db.js'
import { createAppointment, listUpcoming, removeAppointment, setJoined, todayInSwitzerland } from './appointments.js'

vi.mock('../db/db.js', () => ({ connectDb: vi.fn() }))

const cursor = { sort: vi.fn().mockReturnThis(), toArray: vi.fn() }
const collection = { find: vi.fn(() => cursor), insertOne: vi.fn(), findOneAndUpdate: vi.fn(), deleteOne: vi.fn() }
const db = { collection: vi.fn(() => collection) }

const _id = new ObjectId()
const id = _id.toHexString()
const doc = { _id, movieId: 10, movieTitle: 'Dune', cinema: 'Kino', date: '2026-12-20', time: '19:30', memberIds: ['m-anna'] }

describe('Kinotermine', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(connectDb).mockResolvedValue(db as unknown as Db)
  })

  it('bestimmt das heutige Datum in der Schweiz, auch kurz nach Mitternacht', () => {
    // 23:30 UTC ist in Zürich (Winterzeit) schon der nächste Tag
    expect(todayInSwitzerland(new Date('2026-12-14T23:30:00Z'))).toBe('2026-12-15')
  })

  it('liefert Termine ab heute, den nächsten zuerst, mit der ID als Text', async () => {
    cursor.toArray.mockResolvedValue([doc])
    const { _id: _, ...fields } = doc
    expect(await listUpcoming('2026-12-15')).toEqual([{ id, ...fields }])
    expect(db.collection).toHaveBeenCalledWith('appointments')
    expect(collection.find).toHaveBeenCalledWith({ date: { $gte: '2026-12-15' } })
    expect(cursor.sort).toHaveBeenCalledWith({ date: 1, time: 1 })
  })

  it('speichert einen Termin ohne doppelte Teilnehmende', async () => {
    collection.insertOne.mockResolvedValue({ insertedId: _id })
    const { _id: _, ...input } = { ...doc, memberIds: ['m-anna', 'm-anna', 'm-ben'] }
    const saved = await createAppointment(input)
    expect(collection.insertOne).toHaveBeenCalledWith({ ...input, memberIds: ['m-anna', 'm-ben'] })
    expect(saved).toMatchObject({ id, memberIds: ['m-anna', 'm-ben'] })
  })

  it('trägt ein und aus und meldet null, wenn es den Termin nicht gibt', async () => {
    collection.findOneAndUpdate.mockResolvedValue(doc)
    expect(await setJoined(id, 'm-ben', true)).toMatchObject({ id })
    expect(collection.findOneAndUpdate).toHaveBeenCalledWith({ _id }, { $addToSet: { memberIds: 'm-ben' } }, { returnDocument: 'after' })
    await setJoined(id, 'm-ben', false)
    expect(collection.findOneAndUpdate).toHaveBeenLastCalledWith({ _id }, { $pull: { memberIds: 'm-ben' } }, { returnDocument: 'after' })

    collection.findOneAndUpdate.mockResolvedValue(null)
    expect(await setJoined(id, 'm-ben', true)).toBeNull()
  })

  it('löscht einen Termin und meldet, ob es ihn gab', async () => {
    collection.deleteOne.mockResolvedValue({ deletedCount: 1 })
    expect(await removeAppointment(id)).toBe(true)
    expect(collection.deleteOne).toHaveBeenCalledWith({ _id })
    collection.deleteOne.mockResolvedValue({ deletedCount: 0 })
    expect(await removeAppointment(id)).toBe(false)
  })
})
