// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { INDEXES } from './indexes.js'
import { COLLECTIONS, type CollectionName } from './models.js'
import { VALIDATORS } from './schema.js'
import { buildSeed } from './seedData.js'
import { checkJsonSchema } from '../testing/checkJsonSchema.js'

describe('Indizes und Testdaten', () => {
  const seed = buildSeed()

  it('hat für jede Collection eine Index-Liste und Testdaten', () => {
    for (const name of Object.keys(COLLECTIONS) as CollectionName[]) {
      expect(INDEXES[name]).toBeDefined()
      expect(seed[name]).toBeDefined()
    }
  })

  it('vergibt eindeutige Indexnamen', () => {
    const names = Object.values(INDEXES).flat().map((i) => i.options.name)
    expect(new Set(names).size).toBe(names.length)
  })

  it.each(Object.keys(seed) as CollectionName[])('Testdaten in %s erfüllen das Schema', (name) => {
    for (const doc of seed[name]) expect(checkJsonSchema(VALIDATORS[name].$jsonSchema, doc)).toEqual([])
  })

  it('verweist in Stimmen, Favoriten und Terminen nur auf vorhandene Mitglieder', () => {
    const memberIds = new Set(seed.members.map((m) => m.id))
    for (const movie of seed.movies) for (const id of [...Object.keys(movie.votes), ...movie.favoriteOf]) expect(memberIds).toContain(id)
    for (const fav of [...seed.eventFavorites, ...seed.artistFavorites]) expect(memberIds).toContain(fav.memberId)
    for (const appt of seed.appointments) for (const id of appt.memberIds) expect(memberIds).toContain(id)
  })
})
