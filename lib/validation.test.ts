// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { z } from 'zod'
import { artistSchema, eventSchema, movieSchema, tourRadarSchema, validate } from './validation.js'

/** Fehlermeldung oder undefined, wenn gültig */
const errorOf = (schema: z.ZodType, input: unknown) => validate(schema, input).error

describe('validate', () => {
  it('liefert die geprüften Daten ohne unbekannte Felder', () => {
    expect(validate(eventSchema, { tmEventId: 'e1', title: 'Gefälscht' })).toEqual({ data: { tmEventId: 'e1' } })
  })

  it('liefert die erste Fehlermeldung', () => {
    expect(validate(movieSchema, {})).toEqual({ error: 'Ungültige Film-ID' })
  })
})

describe('Eingabeprüfung', () => {
  it('prüft Film-Verweise', () => {
    const movie = { tmdbId: 10, type: 'film' }
    expect(errorOf(movieSchema, movie)).toBeUndefined()
    expect(errorOf(movieSchema, { ...movie, type: 'serie' })).toBeUndefined()
    expect(errorOf(movieSchema, { ...movie, type: 'buch' })).toMatch(/Typ/)
    for (const tmdbId of [undefined, '10', 1.5, 0, -1]) {
      expect(errorOf(movieSchema, { ...movie, tmdbId })).toBe('Ungültige Film-ID')
    }
    expect(errorOf(movieSchema, null)).toBe('Film fehlt')
  })

  it('prüft Künstler-Verweise', () => {
    expect(errorOf(artistSchema, { spotifyArtistId: '4gzpq5DPGxSnKTe4SA8HAU' })).toBeUndefined()
    expect(errorOf(artistSchema, {})).toBe('Künstler-ID fehlt')
    for (const spotifyArtistId of ['zu-kurz', '4gzpq5DPGxSnKTe4SA8HA/', '../4gzpq5DPGxSnKTe4SA8']) {
      expect(errorOf(artistSchema, { spotifyArtistId })).toBe('Ungültige Künstler-ID')
    }
    expect(errorOf(artistSchema, null)).toBe('Künstler fehlt')
  })

  it('prüft die Künstler des Tour-Radars', () => {
    expect(validate(tourRadarSchema, { artists: [' Muse '] })).toEqual({ data: { artists: ['Muse'] } })
    expect(errorOf(tourRadarSchema, { artists: [] })).toMatch(/Mindestens/)
    expect(errorOf(tourRadarSchema, { artists: [' '] })).toBe('Künstler fehlt')
  })

  it('prüft Event-Verweise', () => {
    expect(errorOf(eventSchema, { tmEventId: 'Z698x-Z_1' })).toBeUndefined()
    expect(errorOf(eventSchema, {})).toBe('Event-ID fehlt')
    expect(errorOf(eventSchema, { tmEventId: { $ne: '' } })).toBe('Event-ID fehlt')
    expect(errorOf(eventSchema, { tmEventId: '' })).toBe('Ungültige Event-ID')
    expect(errorOf(eventSchema, { tmEventId: '../x' })).toBe('Ungültige Event-ID')
    expect(errorOf(eventSchema, null)).toBe('Event fehlt')
  })
})
