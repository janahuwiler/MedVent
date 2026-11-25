// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { z } from 'zod'
import {
  appointmentSchema,
  eventSchema,
  movieSchema,
  settingsUpdateSchema,
  validate,
  voteSchema,
} from './validation.js'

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

  it('lässt nur up/down als Stimme zu und schützt den votes-Pfad', () => {
    expect(errorOf(voteSchema, { memberId: 'm1', value: 'up' })).toBeUndefined()
    expect(errorOf(voteSchema, { memberId: 'm1', value: 'maybe' })).toMatch(/Stimme/)
    expect(errorOf(voteSchema, { memberId: 'a.b', value: 'up' })).toMatch(/Mitglieds-ID/)
    expect(errorOf(voteSchema, { memberId: '$set', value: 'up' })).toMatch(/Mitglieds-ID/)
  })

  it('prüft Kinotermine', () => {
    const ok = { movieId: 10, movieTitle: 'X', cinema: 'Kino', date: '2026-12-12', time: '19:30', memberIds: ['m1'] }
    expect(errorOf(appointmentSchema, ok)).toBeUndefined()
    expect(errorOf(appointmentSchema, { ...ok, cinema: ' ' })).toBe('Kino fehlt')
    expect(errorOf(appointmentSchema, { ...ok, cinema: 'x'.repeat(101) })).toMatch(/länger als 100/)
    for (const date of ['12.12.2026', '2026-02-30']) {
      expect(errorOf(appointmentSchema, { ...ok, date })).toMatch(/Datum/)
    }
    for (const time of ['19.30', '25:00', '19:60']) {
      expect(errorOf(appointmentSchema, { ...ok, time })).toMatch(/Uhrzeit/)
    }
    expect(errorOf(appointmentSchema, { ...ok, memberIds: [''] })).toMatch(/Mitglieds-ID/)
    expect(errorOf(appointmentSchema, { ...ok, memberIds: undefined })).toMatch(/Teilnehmende/)
  })

  it('entfernt Leerzeichen am Rand von Texten', () => {
    const result = validate(settingsUpdateSchema, { members: [{ id: 'm1', name: ' Anna ' }] })
    expect(result.data).toEqual({ members: [{ id: 'm1', name: 'Anna' }] })
  })

  it('prüft Mitglieder in den Einstellungen', () => {
    const error = (members: unknown) => errorOf(settingsUpdateSchema, { members })
    expect(error([{ id: 'm1', name: 'Anna' }, { id: 'm2', name: 'Anna' }])).toBeUndefined()
    expect(error([{ id: 'm1', name: 'A' }, { id: 'm1', name: 'B' }])).toMatch(/eindeutig/)
    expect(error([{ id: 'a.b', name: 'A' }])).toMatch(/Mitglieds-ID/)
    expect(error([{ id: 'm1', name: ' ' }])).toBe('Name fehlt')
    expect(error('Anna')).toBe('Mitglieder ungültig')
  })

  it('prüft Profil und Benachrichtigungen', () => {
    const profile = { displayName: 'Anna', email: 'anna@example.com', region: 'Schweiz' }
    const notifications = { tour: true, kino: false, newData: true }
    expect(errorOf(settingsUpdateSchema, { profile, notifications })).toBeUndefined()
    expect(errorOf(settingsUpdateSchema, { profile: { ...profile, email: '' } })).toBeUndefined()
    expect(errorOf(settingsUpdateSchema, { profile: { ...profile, email: 'anna' } })).toMatch(/E-Mail/)
    expect(errorOf(settingsUpdateSchema, { profile: 'Anna' })).toBe('Ungültiges Profil')
    expect(errorOf(settingsUpdateSchema, { notifications: { ...notifications, kino: 'ja' } })).toBe('Ungültiger Wert')
  })

  it('lehnt unbekannte Felder in den Einstellungen ab', () => {
    expect(errorOf(settingsUpdateSchema, { _id: 'x' })).toBe('Unbekanntes Feld: _id')
    expect(errorOf(settingsUpdateSchema, { notifications: { tour: true, kino: true, newData: true, sms: true } })).toBe(
      'Unbekanntes Feld: sms',
    )
    expect(errorOf(settingsUpdateSchema, null)).toBe('Ungültige Einstellungen')
  })
})
