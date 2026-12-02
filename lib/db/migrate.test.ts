// @vitest-environment node
import type { Db } from 'mongodb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { assignFavorites, countUnassigned, migrateNonFavorites } from './migrate.js'

/** Nachbau der Datenbank: eine Collection pro Name */
function fakeDb(owner: { id: string; name: string } | null) {
  const collections: Record<string, Record<string, ReturnType<typeof vi.fn>>> = {}
  const db = {
    collection: (name: string) =>
      (collections[name] ??= {
        countDocuments: vi.fn(async () => 2),
        updateMany: vi.fn(async () => ({ modifiedCount: 1 })),
        findOne: vi.fn(async () => owner),
        find: vi.fn(() => ({ toArray: async () => [{ name: 'Anna' }, { name: 'Ben' }] })),
      }),
  }
  return { db: db as unknown as Db, collections }
}

describe('Migration: Favoriten pro Mitglied', () => {
  let fake: ReturnType<typeof fakeDb>
  beforeEach(() => {
    fake = fakeDb({ id: 'm-anna', name: 'Anna' })
  })

  it('zählt Favoriten ohne Profil', async () => {
    expect(await countUnassigned(fake.db)).toBe(6)
    expect(fake.collections.eventFavorites.countDocuments).toHaveBeenCalledWith({ memberId: { $exists: false } })
    expect(fake.collections.movies.countDocuments).toHaveBeenCalledWith({ isFavorite: true })
  })

  it('stellt Filme ohne Favorit ohne Profil um', async () => {
    await migrateNonFavorites(fake.db)
    expect(fake.collections.movies.updateMany).toHaveBeenCalledWith(
      { isFavorite: false },
      { $set: { favoriteOf: [] }, $unset: { isFavorite: '' } },
    )
  })

  it('ordnet alle bisherigen Favoriten dem Profil zu, Gross-/Kleinschreibung egal', async () => {
    expect(await assignFavorites(fake.db, 'anna')).toEqual({ owner: 'Anna', count: 3 })
    expect(fake.collections.members.findOne).toHaveBeenCalledWith(
      { name: 'anna' },
      { collation: { locale: 'de', strength: 2 } },
    )
    for (const name of ['eventFavorites', 'artistFavorites']) {
      expect(fake.collections[name].updateMany).toHaveBeenCalledWith(
        { memberId: { $exists: false } },
        { $set: { memberId: 'm-anna' } },
      )
    }
    expect(fake.collections.movies.updateMany).toHaveBeenCalledWith(
      { isFavorite: true },
      { $set: { favoriteOf: ['m-anna'] }, $unset: { isFavorite: '' } },
    )
  })

  it('nennt bei einem unbekannten Profil die vorhandenen', async () => {
    fake = fakeDb(null)
    await expect(assignFavorites(fake.db, 'Zoe')).rejects.toThrow('Kein Profil «Zoe». Vorhanden: Anna, Ben')
    expect(fake.collections.movies).toBeUndefined()
  })
})
