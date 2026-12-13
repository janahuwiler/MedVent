import type { TourDate } from '../../shared/media.ts'

// Anzeigeformate für die Oberfläche (Schweizer Schreibweise)

/** Ort eines Tour-Termins: «Zürich, CH · Hallenstadion» bzw. «Online-Stream» */
export function formatTourPlace({ online, city, country, venue }: TourDate): string {
  if (online) return 'Online-Stream'
  return [country ? `${city}, ${country}` : city, venue].filter(Boolean).join(' · ')
}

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

/** Abstand zu jetzt in Worten: "gerade eben", "vor 5 Minuten", "vor 3 Stunden", "gestern", "vor 4 Tagen" */
export function formatRelativeTime(iso: string, now: number): string {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000)
  if (minutes < 1) return 'gerade eben'
  if (minutes < 60) return minutes === 1 ? 'vor 1 Minute' : `vor ${minutes} Minuten`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return hours === 1 ? 'vor 1 Stunde' : `vor ${hours} Stunden`
  const days = Math.floor(hours / 24)
  return days === 1 ? 'gestern' : `vor ${days} Tagen`
}
