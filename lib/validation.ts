import { z } from 'zod'
import { MOVIE_LISTS } from '../shared/media.js'

// Eingabeprüfung für Anfragen an die API mit Zod
//
// Jedes Schema beschreibt die erlaubte Form und die Fehlermeldung (HTTP 400), unbekannte Felder
// werden entfernt. MongoDB prüft die gespeicherten Dokumente zusätzlich (db/schema.ts).

/** Film oder Serie: nur der Verweis auf TMDB */
export const movieSchema = z.object(
  {
    tmdbId: z.int('Ungültige Film-ID').positive('Ungültige Film-ID'),
    type: z.enum(['film', 'serie'], 'Typ muss film oder serie sein'),
  },
  'Film fehlt',
)

/** Film auf eine Liste setzen (active) oder von ihr nehmen */
export const movieListSchema = movieSchema.extend({
  list: z.enum(MOVIE_LISTS, 'Liste muss favorite oder watchlist sein'),
  active: z.boolean('active muss true oder false sein'),
})

/**
 * Event: nur der Verweis auf Ticketmaster. Das Muster verhindert, dass über die ID
 * ein anderer Pfad der Ticketmaster-API aufgerufen wird.
 */
export const eventSchema = z.object(
  {
    tmEventId: z.string('Event-ID fehlt').regex(/^[A-Za-z0-9_-]{1,64}$/, 'Ungültige Event-ID'),
  },
  'Event fehlt',
)

/** Künstler: nur der Verweis auf Spotify (22 Zeichen, Buchstaben und Ziffern) */
export const artistSchema = z.object(
  {
    spotifyArtistId: z.string('Künstler-ID fehlt').regex(/^[A-Za-z0-9]{22}$/, 'Ungültige Künstler-ID'),
  },
  'Künstler fehlt',
)

/** Künstlernamen für den Tour-Radar */
export const tourRadarSchema = z.object({
  artists: z
    .array(
      z
        .string()
        .trim()
        .min(1, 'Künstler fehlt')
        .max(100, 'Künstlername ist länger als 100 Zeichen'),
    )
    .min(1, 'Mindestens ein Künstler erwartet')
    .max(20, 'Höchstens 20 Künstler erlaubt'),
})

type Validated<T> = { data: T; error?: undefined } | { data?: undefined; error: string }

/** Prüft eine Eingabe; liefert die geprüften Daten oder die erste Fehlermeldung. */
export function validate<T>(schema: z.ZodType<T>, input: unknown): Validated<T> {
  const result = schema.safeParse(input)
  return result.success ? { data: result.data } : { error: result.error.issues[0].message }
}
