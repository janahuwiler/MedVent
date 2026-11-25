// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { z } from 'zod'
import { eventSchema, movieSchema, validate } from './validation.js'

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

  it('prüft Event-Verweise', () => {
    expect(errorOf(eventSchema, { tmEventId: 'Z698x-Z_1' })).toBeUndefined()
    expect(errorOf(eventSchema, {})).toBe('Event-ID fehlt')
    expect(errorOf(eventSchema, { tmEventId: { $ne: '' } })).toBe('Event-ID fehlt')
    expect(errorOf(eventSchema, { tmEventId: '' })).toBe('Ungültige Event-ID')
    expect(errorOf(eventSchema, { tmEventId: '../x' })).toBe('Ungültige Event-ID')
    expect(errorOf(eventSchema, null)).toBe('Event fehlt')
  })
})
