import { describe, expect, it } from 'vitest'
import { formatEventDate } from './format.ts'

describe('formatEventDate', () => {
  it('zeigt Datum und Uhrzeit, ohne Uhrzeit nur das Datum', () => {
    expect(formatEventDate('2026-12-13', '20:00:00')).toBe('So., 13. Dez. 2026 · 20:00')
    expect(formatEventDate('2026-12-13', null)).toBe('So., 13. Dez. 2026')
  })

  it('meldet ein fehlendes Datum', () => {
    expect(formatEventDate('', null)).toBe('Datum offen')
  })
})
