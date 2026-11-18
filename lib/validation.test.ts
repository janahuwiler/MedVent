// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { checkAppointment, checkEvent, checkMovie, checkSettingsUpdate, checkVote } from './validation.js'

const movie = {
  id: 10,
  title: 'Inside Out 2',
  type: 'film',
  year: '2024',
  genre: 'Animation',
  rating: 7.9,
  overview: '',
  posterPath: null,
}

describe('Eingabeprüfung', () => {
  it('akzeptiert einen gültigen Film und lehnt fehlende Felder ab', () => {
    expect(checkMovie(movie)).toBeNull()
    expect(checkMovie({ ...movie, title: '' })).toBe('Filmtitel fehlt')
    expect(checkMovie({ ...movie, type: 'buch' })).toMatch(/Typ/)
    expect(checkMovie({ ...movie, id: '10' })).toBe('Film-ID fehlt')
    expect(checkMovie(null)).toBe('Film fehlt')
  })

  it('prüft Events', () => {
    expect(checkEvent({ id: 'e1', title: 'Konzert' })).toBeNull()
    expect(checkEvent({ id: '', title: 'Konzert' })).toBe('Event-ID fehlt')
    expect(checkEvent({ id: 'e1' })).toBe('Eventtitel fehlt')
  })

  it('lässt nur up/down als Stimme zu und schützt den votes-Pfad', () => {
    expect(checkVote({ memberId: 'm1', value: 'up' })).toBeNull()
    expect(checkVote({ memberId: 'm1', value: 'maybe' })).toMatch(/Stimme/)
    expect(checkVote({ memberId: 'a.b', value: 'up' })).toMatch(/Mitglieds-ID/)
    expect(checkVote({ memberId: '$set', value: 'up' })).toMatch(/Mitglieds-ID/)
  })

  it('prüft Datum, Uhrzeit und Teilnehmende von Kinoterminen', () => {
    const ok = { movieId: 10, movieTitle: 'X', cinema: 'Kino', date: '2026-12-12', time: '19:30', memberIds: ['m1'] }
    expect(checkAppointment(ok)).toBeNull()
    expect(checkAppointment({ ...ok, cinema: ' ' })).toBe('Kino fehlt')
    expect(checkAppointment({ ...ok, date: '12.12.2026' })).toMatch(/Datum/)
    expect(checkAppointment({ ...ok, time: '19.30' })).toMatch(/Uhrzeit/)
    expect(checkAppointment({ ...ok, memberIds: [''] })).toMatch(/Teilnehmende/)
  })

  it('lässt in den Einstellungen nur bekannte Felder und eindeutige Mitglieds-IDs zu', () => {
    expect(checkSettingsUpdate({ members: [{ id: 'm1', name: 'Anna' }, { id: 'm2', name: 'Anna' }] })).toBeNull()
    expect(checkSettingsUpdate({ _id: 'x' })).toMatch(/Unbekanntes Feld/)
    expect(checkSettingsUpdate({ members: [{ id: 'm1', name: 'A' }, { id: 'm1', name: 'B' }] })).toMatch(/eindeutig/)
    expect(checkSettingsUpdate({ members: [{ id: 'a.b', name: 'A' }] })).toMatch(/ungültig/)
    expect(checkSettingsUpdate({ members: 'Anna' })).toMatch(/ungültig/)
  })
})
