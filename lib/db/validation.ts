import { z } from 'zod'
import { MEMBER_ID_PATTERN, TM_EVENT_ID_PATTERN } from './models.js'

// Eingabeprüfung für Request-Bodies mit Zod
//
// Jedes Schema beschreibt die erlaubte Form und die Fehlermeldung (HTTP 400). Geprüft wird,
// bevor MongoDB das Dokument mit "Document failed validation" abweist (schema.ts).
// Unbekannte Felder werden entfernt, beim Ändern der Einstellungen abgelehnt.

const MAX_TEXT_LENGTH = 100

/** Text ohne Leerzeichen am Rand, nicht leer und nicht zu lang */
const text = (name: string) =>
  z
    .string(`${name} fehlt`)
    .trim()
    .min(1, `${name} fehlt`)
    .max(MAX_TEXT_LENGTH, `${name} ist länger als ${MAX_TEXT_LENGTH} Zeichen`)

const tmdbId = z.int('Ungültige Film-ID').positive('Ungültige Film-ID')
const memberId = z.string('Ungültige Mitglieds-ID').regex(new RegExp(MEMBER_ID_PATTERN), 'Ungültige Mitglieds-ID')

/** Film oder Serie: nur der Verweis auf TMDB */
export const movieSchema = z.object(
  {
    tmdbId,
    type: z.enum(['film', 'serie'], 'Typ muss film oder serie sein'),
  },
  'Film fehlt',
)

/** Event: nur der Verweis auf Ticketmaster */
export const eventSchema = z.object(
  {
    tmEventId: z.string('Event-ID fehlt').regex(new RegExp(TM_EVENT_ID_PATTERN), 'Ungültige Event-ID'),
  },
  'Event fehlt',
)

export const voteSchema = z.object(
  {
    memberId,
    value: z.enum(['up', 'down'], 'Stimme muss up oder down sein'),
  },
  'Stimme fehlt',
)

export const appointmentSchema = z.object(
  {
    movieId: tmdbId,
    movieTitle: text('Filmtitel'),
    cinema: text('Kino'),
    date: z.iso.date('Gültiges Datum im Format JJJJ-MM-TT erwartet'),
    time: z.string('Uhrzeit fehlt').regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Uhrzeit im Format HH:MM erwartet'),
    memberIds: z.array(memberId, 'Teilnehmende fehlen'),
  },
  'Termin fehlt',
)

/** Änderung der Einstellungen: alle Bereiche optional, aber nur bekannte Felder */
export const settingsUpdateSchema = z.strictObject(
  {
    profile: z
      .strictObject(
        {
          displayName: text('Anzeigename'),
          email: z.email('Ungültige E-Mail-Adresse').or(z.literal('')),
          region: text('Region'),
        },
        unknownFieldOr('Ungültiges Profil'),
      )
      .optional(),
    members: z
      .array(z.object({ id: memberId, name: text('Name') }, 'Ungültiges Mitglied'), 'Mitglieder ungültig')
      .refine(
        (members) => new Set(members.map((m) => m.id)).size === members.length,
        'Mitglieds-IDs müssen eindeutig sein',
      )
      .optional(),
    notifications: z
      .strictObject(
        { tour: z.boolean('Ungültiger Wert'), kino: z.boolean('Ungültiger Wert'), newData: z.boolean('Ungültiger Wert') },
        unknownFieldOr('Ungültige Benachrichtigungen'),
      )
      .optional(),
  },
  unknownFieldOr('Ungültige Einstellungen'),
)

/** Nennt bei strictObject das unbekannte Feld, sonst die angegebene Meldung */
function unknownFieldOr(message: string) {
  return {
    error: (issue: { code?: string; keys?: string[] }) =>
      issue.code === 'unrecognized_keys' ? `Unbekanntes Feld: ${issue.keys?.join(', ')}` : message,
  }
}

type Validated<T> = { data: T; error?: undefined } | { data?: undefined; error: string }

/** Prüft eine Eingabe; liefert die geprüften Daten oder die erste Fehlermeldung. */
export function validate<T>(schema: z.ZodType<T>, input: unknown): Validated<T> {
  const result = schema.safeParse(input)
  return result.success ? { data: result.data } : { error: result.error.issues[0].message }
}
