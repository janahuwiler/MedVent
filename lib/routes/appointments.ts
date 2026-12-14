import { logActivity } from '../activities/activities.js'
import { currentMemberId, profileRequired } from '../auth/currentMember.js'
import { listMembers } from '../auth/members.js'
import { badRequest, errorResponse, notFound, ok } from '../http.js'
import { createAppointment, listUpcoming, removeAppointment, setJoined, todayInSwitzerland } from '../movies/appointments.js'
import { getMovie } from '../movies/tmdb.js'
import { appointmentIdSchema, appointmentJoinSchema, appointmentSchema, validate } from '../validation.js'

// Kino-Planer: geplante Kinobesuche, gemeinsam für alle
//
//   GET    /api/appointments                 → { results: Appointment[] }, ab heute, der nächste zuerst
//   POST   /api/appointments                 { "tmdbId": 10, "cinema": "…", "date": "JJJJ-MM-TT",
//                                              "time": "HH:MM", "memberIds": ["…"] } → Appointment
//   PUT    /api/appointments                 { "id": "…", "joined": true|false } → Appointment
//                                            eigene Teilnahme ein- oder austragen
//   DELETE /api/appointments?id=<id>         → { id }
//
// Den Filmtitel holt der Server selbst bei TMDB. Kino und Uhrzeit sind frei, weil es keine
// kostenlose API für Spielzeiten pro Kino gibt.

export async function GET(): Promise<Response> {
  try {
    return ok({ results: await listUpcoming() })
  } catch (err) {
    return errorResponse(err)
  }
}

export async function POST(request: Request): Promise<Response> {
  const { data, error } = validate(appointmentSchema, await request.json().catch(() => null))
  if (error !== undefined) return badRequest(error)
  const { tmdbId, cinema, date, time, memberIds } = data
  if (date < todayInSwitzerland()) return badRequest('Das Datum liegt in der Vergangenheit')

  try {
    const memberId = await currentMemberId(request)
    if (!memberId) return profileRequired()
    const known = new Set((await listMembers()).map((m) => m.id))
    if (!memberIds.every((id) => known.has(id))) return badRequest('Unbekanntes Mitglied')

    const movie = await getMovie('film', tmdbId)
    if (!movie) return notFound()
    const appointment = await createAppointment({ movieId: movie.id, movieTitle: movie.title, cinema, date, time, memberIds })
    const day = date.split('-').reverse().join('.')
    await logActivity(memberId, 'appointment_created', `hat ${movie.title} im ${cinema} am ${day} geplant`)
    return ok(appointment)
  } catch (err) {
    return errorResponse(err)
  }
}

export async function PUT(request: Request): Promise<Response> {
  const { data, error } = validate(appointmentJoinSchema, await request.json().catch(() => null))
  if (error !== undefined) return badRequest(error)

  try {
    const memberId = await currentMemberId(request)
    if (!memberId) return profileRequired()
    const appointment = await setJoined(data.id, memberId, data.joined)
    return appointment ? ok(appointment) : notFound('Kinobesuch nicht gefunden')
  } catch (err) {
    return errorResponse(err)
  }
}

export async function DELETE(request: Request): Promise<Response> {
  const { data, error } = validate(appointmentIdSchema, { id: new URL(request.url).searchParams.get('id') })
  if (error !== undefined) return badRequest(error)

  try {
    if (!(await removeAppointment(data.id))) return notFound('Kinobesuch nicht gefunden')
    return ok(data)
  } catch (err) {
    return errorResponse(err)
  }
}
