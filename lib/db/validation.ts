import {
  type AppointmentDoc,
  type EventFavoriteDoc,
  type Member,
  MEMBER_ID_PATTERN,
  type MovieDoc,
  TM_EVENT_ID_PATTERN,
} from './models.js'

// Eingabeprüfung für Request-Bodies - Liefert eine verständliche Fehlermeldung
// (HTTP 400), bevor MongoDB das Dokument mit "Document failed validation" abweist.
// Rückgabe: null = gültig, sonst die Fehlermeldung.

const memberIdRegex = new RegExp(MEMBER_ID_PATTERN)
const tmEventIdRegex = new RegExp(TM_EVENT_ID_PATTERN)

const isStr = (v: unknown): v is string => typeof v === 'string'
const isNonEmpty = (v: unknown): v is string => isStr(v) && v.trim().length > 0
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isMemberId = (v: unknown): v is string => isStr(v) && memberIdRegex.test(v)
const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** Film bzw. Serie: nur der Verweis auf TMDB, die Daten selbst werden live geladen. */
export function checkMovie(body: unknown): string | null {
  if (!isObject(body)) return 'Film fehlt'
  const m = body as Partial<MovieDoc>
  if (!isNum(m.tmdbId)) return 'Film-ID fehlt'
  if (m.type !== 'film' && m.type !== 'serie') return 'Typ muss film oder serie sein'
  return null
}

/** Event: nur der Verweis auf Ticketmaster, die Daten selbst werden live geladen. */
export function checkEvent(body: unknown): string | null {
  if (!isObject(body)) return 'Event fehlt'
  const e = body as Partial<EventFavoriteDoc>
  if (!isNonEmpty(e.tmEventId)) return 'Event-ID fehlt'
  if (!tmEventIdRegex.test(e.tmEventId)) return 'Ungültige Event-ID'
  return null
}

export function checkVote(body: unknown): string | null {
  if (!isObject(body)) return 'Stimme fehlt'
  if (!isMemberId(body.memberId)) return 'Ungültige Mitglieds-ID'
  if (body.value !== 'up' && body.value !== 'down') return 'Stimme muss up oder down sein'
  return null
}

export function checkAppointment(body: unknown): string | null {
  if (!isObject(body)) return 'Termin fehlt'
  const a = body as Partial<AppointmentDoc>
  if (!isNum(a.movieId)) return 'Film fehlt'
  if (!isNonEmpty(a.movieTitle)) return 'Filmtitel fehlt'
  if (!isNonEmpty(a.cinema)) return 'Kino fehlt'
  if (!isStr(a.date) || !/^\d{4}-\d{2}-\d{2}$/.test(a.date)) return 'Datum im Format JJJJ-MM-TT erwartet'
  if (!isStr(a.time) || !/^\d{2}:\d{2}$/.test(a.time)) return 'Uhrzeit im Format HH:MM erwartet'
  if (!Array.isArray(a.memberIds) || !a.memberIds.every(isMemberId)) return 'Teilnehmende ungültig'
  return null
}

/** Nur bekannte Felder erlauben – verhindert, dass ein Update z. B. _id oder fremde Felder setzt. */
export function checkSettingsUpdate(body: unknown): string | null {
  if (!isObject(body)) return 'Ungültige Einstellungen'
  const allowed = ['profile', 'members', 'notifications']
  const unknownKey = Object.keys(body).find((k) => !allowed.includes(k))
  if (unknownKey) return `Unbekanntes Feld: ${unknownKey}`

  if (body.members !== undefined) {
    if (!Array.isArray(body.members)) return 'Mitglieder ungültig'
    const members = body.members as Partial<Member>[]
    if (!members.every((m) => isObject(m) && isMemberId(m.id) && isNonEmpty(m.name))) return 'Mitglieder ungültig'
    if (new Set(members.map((m) => m.id)).size !== members.length) return 'Mitglieds-IDs müssen eindeutig sein'
  }
  return null
}
