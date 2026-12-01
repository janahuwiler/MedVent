// @vitest-environment node
import type { Db } from 'mongodb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { connectDb } from '../db/db.js'
import type { MemberDoc } from '../db/models.js'
import {
  changePin,
  checkPin,
  createMember,
  getMember,
  listMembers,
  MAX_PIN_ATTEMPTS,
  PIN_LOCK_MINUTES,
  removeMember,
} from './members.js'
import { hashPin, verifyPin } from './secrets.js'

vi.mock('../db/db.js', () => ({ connectDb: vi.fn() }))

const cursor = { collation: vi.fn().mockReturnThis(), sort: vi.fn().mockReturnThis(), toArray: vi.fn() }
const collection = {
  find: vi.fn(() => cursor),
  findOne: vi.fn(),
  insertOne: vi.fn(),
  updateOne: vi.fn(),
  deleteOne: vi.fn(),
  countDocuments: vi.fn(),
}
const db = { collection: vi.fn(() => collection) }

const PIN_HASH = hashPin('1234')
const anna = (overrides: Partial<MemberDoc> = {}): MemberDoc => ({
  id: 'm-anna',
  name: 'Anna',
  pinHash: PIN_HASH,
  email: null,
  failedPinAttempts: 0,
  pinLockedUntil: null,
  createdAt: new Date(),
  ...overrides,
})
const now = new Date('2026-12-01T12:00:00Z')

describe('Mitglieder', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(connectDb).mockResolvedValue(db as unknown as Db)
  })

  it('listet nur ID und Name, alphabetisch', async () => {
    cursor.toArray.mockResolvedValue([{ id: 'm-anna', name: 'Anna' }])
    expect(await listMembers()).toEqual([{ id: 'm-anna', name: 'Anna' }])
    expect(db.collection).toHaveBeenCalledWith('members')
    expect(collection.find).toHaveBeenCalledWith({}, { projection: { _id: 0, id: 1, name: 1 } })
    expect(cursor.sort).toHaveBeenCalledWith({ name: 1 })
  })

  it('liefert ein Mitglied ohne PIN-Hash', async () => {
    collection.findOne.mockResolvedValue({ id: 'm-anna', name: 'Anna' })
    expect(await getMember('m-anna')).toEqual({ id: 'm-anna', name: 'Anna' })
    collection.findOne.mockResolvedValue(null)
    expect(await getMember('x')).toBeNull()
  })

  it('legt ein Mitglied mit gehashtem PIN an', async () => {
    const member = await createMember('Ben', '4321')
    expect(member).toEqual({ id: expect.stringMatching(/^[\w-]+$/), name: 'Ben' })
    const doc = collection.insertOne.mock.calls[0][0] as MemberDoc
    expect(doc).toMatchObject({ name: 'Ben', email: null, failedPinAttempts: 0, pinLockedUntil: null })
    expect(verifyPin('4321', doc.pinHash)).toBe(true)
  })

  it('meldet einen bereits vergebenen Namen', async () => {
    collection.insertOne.mockRejectedValue(Object.assign(new Error('dup'), { code: 11000 }))
    expect(await createMember('Anna', '1234')).toBeNull()
  })

  it('entfernt ein Mitglied', async () => {
    collection.deleteOne.mockResolvedValue({ deletedCount: 1 })
    expect(await removeMember('m-anna')).toBe(true)
    collection.deleteOne.mockResolvedValue({ deletedCount: 0 })
    expect(await removeMember('x')).toBe(false)
  })

  it('setzt einen neuen PIN und hebt eine Sperre auf', async () => {
    await changePin('m-anna', '9999')
    const [filter, update] = collection.updateOne.mock.calls[0] as [unknown, { $set: MemberDoc }]
    expect(filter).toEqual({ id: 'm-anna' })
    expect(verifyPin('9999', update.$set.pinHash)).toBe(true)
    expect(update.$set).toMatchObject({ failedPinAttempts: 0, pinLockedUntil: null })
  })
})

describe('PIN prüfen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(connectDb).mockResolvedValue(db as unknown as Db)
  })

  it('meldet den richtigen PIN und setzt Fehlversuche zurück', async () => {
    collection.findOne.mockResolvedValue(anna({ failedPinAttempts: 2 }))
    expect(await checkPin('m-anna', '1234', now)).toEqual({ result: 'ok', member: { id: 'm-anna', name: 'Anna' } })
    expect(collection.updateOne).toHaveBeenCalledWith({ id: 'm-anna' }, { $set: { failedPinAttempts: 0, pinLockedUntil: null } })
  })

  it('zählt falsche PINs und nennt die verbleibenden Versuche', async () => {
    collection.findOne.mockResolvedValue(anna({ failedPinAttempts: 1 }))
    expect(await checkPin('m-anna', '0000', now)).toEqual({ result: 'wrong', attemptsLeft: MAX_PIN_ATTEMPTS - 2 })
    expect(collection.updateOne).toHaveBeenCalledWith({ id: 'm-anna' }, { $set: { failedPinAttempts: 2, pinLockedUntil: null } })
  })

  it('sperrt nach zu vielen falschen PINs', async () => {
    collection.findOne.mockResolvedValue(anna({ failedPinAttempts: MAX_PIN_ATTEMPTS - 1 }))
    const until = new Date(now.getTime() + PIN_LOCK_MINUTES * 60_000)
    expect(await checkPin('m-anna', '0000', now)).toEqual({ result: 'locked', until })
    expect(collection.updateOne).toHaveBeenCalledWith({ id: 'm-anna' }, { $set: { failedPinAttempts: 0, pinLockedUntil: until } })
  })

  it('lehnt während der Sperre auch den richtigen PIN ab', async () => {
    const until = new Date(now.getTime() + 60_000)
    collection.findOne.mockResolvedValue(anna({ pinLockedUntil: until }))
    expect(await checkPin('m-anna', '1234', now)).toEqual({ result: 'locked', until })
    expect(collection.updateOne).not.toHaveBeenCalled()
  })

  it('zählt nach einer abgelaufenen Sperre von vorn', async () => {
    collection.findOne.mockResolvedValue(anna({ pinLockedUntil: new Date(now.getTime() - 1000), failedPinAttempts: 0 }))
    expect(await checkPin('m-anna', '0000', now)).toEqual({ result: 'wrong', attemptsLeft: MAX_PIN_ATTEMPTS - 1 })
  })

  it('meldet ein unbekanntes Profil', async () => {
    collection.findOne.mockResolvedValue(null)
    expect(await checkPin('x', '1234', now)).toEqual({ result: 'unknown' })
  })
})
