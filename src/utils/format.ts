// Anzeigeformate für die Oberfläche (Schweizer Schreibweise)

/** "2026-12-13" + "20:00:00" → "So., 13. Dez. 2026 · 20:00"; ohne Datum "Datum offen" */
export function formatEventDate(date: string, time: string | null): string {
  if (!date) return 'Datum offen'
  const day = new Date(`${date}T00:00:00Z`).toLocaleDateString('de-CH', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
  return time ? `${day} · ${time.slice(0, 5)}` : day
}
