import { describe, expect, it } from 'vitest'
import { formatEventDate, formatRelativeTime } from './format.ts'

describe('formatEventDate', () => {
  it('zeigt Datum und Uhrzeit, ohne Uhrzeit nur das Datum', () => {
    expect(formatEventDate('2026-12-13', '20:00:00')).toBe('So., 13. Dez. 2026 · 20:00')
    expect(formatEventDate('2026-12-13', null)).toBe('So., 13. Dez. 2026')
  })

  it('meldet ein fehlendes Datum', () => {
    expect(formatEventDate('', null)).toBe('Datum offen')
  })
})

describe('formatRelativeTime', () => {
  const now = Date.parse('2026-12-15T12:00:00Z')
  const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString()

  it.each([
    [0, 'gerade eben'],
    [1, 'vor 1 Minute'],
    [59, 'vor 59 Minuten'],
    [60, 'vor 1 Stunde'],
    [23 * 60, 'vor 23 Stunden'],
    [24 * 60, 'gestern'],
    [4 * 24 * 60, 'vor 4 Tagen'],
  ])('vor %i Minuten → «%s»', (minutes, text) => {
    expect(formatRelativeTime(ago(minutes), now)).toBe(text)
  })
})
