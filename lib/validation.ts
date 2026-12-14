import { z } from 'zod'
import { PIN_PATTERN } from '../shared/auth.js'
import { MOVIE_LISTS, TOUR_COUNTRIES, VOTES } from '../shared/media.js'
import { MEMBER_ID_PATTERN } from './db/models.js'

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

/** Stimme auf der Watchlist: up, down oder null (Stimme zurücknehmen) */
export const movieVoteSchema = movieSchema.extend({
  vote: z.enum(VOTES, 'Stimme muss up, down oder null sein').nullable(),
})

/** Kinobesuch planen; den Titel holt der Server selbst bei TMDB */
export const appointmentSchema = z.object(
  {
    tmdbId: z.int('Ungültige Film-ID').positive('Ungültige Film-ID'),
    cinema: z.string('Kino fehlt').trim().min(1, 'Kino fehlt').max(60, 'Kino ist länger als 60 Zeichen'),
    date: z.iso.date('Datum muss JJJJ-MM-TT sein'),
    time: z.string('Uhrzeit fehlt').regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Uhrzeit muss HH:MM sein'),
    memberIds: z
      .array(z.string().regex(new RegExp(MEMBER_ID_PATTERN), 'Ungültiges Mitglied'), 'Teilnehmende fehlen')
      .min(1, 'Mindestens eine Person muss mitkommen')
      .max(20, 'Höchstens 20 Teilnehmende'),
  },
  'Termin fehlt',
)

/** ID eines Kinobesuchs (ObjectId von MongoDB) */
export const appointmentIdSchema = z.object({ id: z.string('ID fehlt').regex(/^[a-f\d]{24}$/, 'Ungültige ID') })

/** sich bei einem Kinobesuch eintragen (true) oder austragen (false) */
export const appointmentJoinSchema = appointmentIdSchema.extend({ joined: z.boolean('joined muss true oder false sein') })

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

/** sich bei einem geplanten Konzert eintragen (true) oder austragen (false) */
export const concertJoinSchema = eventSchema.extend({ joined: z.boolean('joined muss true oder false sein') })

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
  /** ohne Angabe: weltweit */
  country: z.enum(TOUR_COUNTRIES.map((c) => c.value), 'Unbekanntes Land').optional(),
})

// ---------------------------------------------------------------------------
// Anmeldung und Mitglieder
// ---------------------------------------------------------------------------

const pin = (missing: string) => z.string(missing).regex(PIN_PATTERN, 'Der PIN besteht aus 4 Ziffern')

/** Gemeinsames Passwort (Länge begrenzt, damit niemand riesige Eingaben hashen lässt) */
export const passwordSchema = z.object(
  { password: z.string('Passwort fehlt').min(1, 'Passwort fehlt').max(200, 'Passwort zu lang') },
  'Passwort fehlt',
)

/** Profil wählen: Mitglied und PIN */
export const profileSchema = z.object(
  {
    memberId: z.string('Profil fehlt').regex(new RegExp(MEMBER_ID_PATTERN), 'Ungültiges Profil'),
    pin: pin('PIN fehlt'),
  },
  'Profil fehlt',
)

/** Neues Mitglied */
export const newMemberSchema = z.object(
  {
    name: z.string('Name fehlt').trim().min(1, 'Name fehlt').max(30, 'Name ist länger als 30 Zeichen'),
    pin: pin('PIN fehlt'),
  },
  'Mitglied fehlt',
)

/** Eigenen PIN ändern */
export const changePinSchema = z.object(
  { currentPin: pin('Bisheriger PIN fehlt'), newPin: pin('Neuer PIN fehlt') },
  'PIN fehlt',
)

type Validated<T> = { data: T; error?: undefined } | { data?: undefined; error: string }

/** Prüft eine Eingabe; liefert die geprüften Daten oder die erste Fehlermeldung. */
export function validate<T>(schema: z.ZodType<T>, input: unknown): Validated<T> {
  const result = schema.safeParse(input)
  return result.success ? { data: result.data } : { error: result.error.issues[0].message }
}
