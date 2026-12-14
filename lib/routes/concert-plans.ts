import { logActivity } from '../activities/activities.js'
import { currentMemberId, profileRequired } from '../auth/currentMember.js'
import { listPlans, planConcert, removePlan, setJoined } from '../events/plans.js'
import { getEvent } from '../events/ticketmaster.js'
import { badRequest, errorResponse, notFound, ok } from '../http.js'
import { todayInSwitzerland } from '../movies/appointments.js'
import { concertJoinSchema, eventSchema, validate } from '../validation.js'

// Konzert-Planer: geplante Konzerte, gemeinsam für alle
//
//   GET    /api/concert-plans                                    → { results: ConcertPlan[] }, ab heute
//   POST   /api/concert-plans   { "tmEventId": "<id>" }          planen bzw. mitkommen → ConcertPlan
//   PUT    /api/concert-plans   { "tmEventId": "<id>", "joined": true|false }
//                                                                eigene Teilnahme ein- oder austragen → ConcertPlan
//   DELETE /api/concert-plans?tmEventId=<id>                     → { tmEventId }
//
// Beim Planen holt der Server das Event selbst bei Ticketmaster, wie bei den Event-Favoriten.

export async function GET(): Promise<Response> {
  try {
    return ok({ results: await listPlans(todayInSwitzerland()) })
  } catch (err) {
    return errorResponse(err)
  }
}

export async function POST(request: Request): Promise<Response> {
  const { data, error } = validate(eventSchema, await request.json().catch(() => null))
  if (error !== undefined) return badRequest(error)

  try {
    const memberId = await currentMemberId(request)
    if (!memberId) return profileRequired()
    const event = await getEvent(data.tmEventId)
    const { plan, created } = await planConcert(memberId, event)
    if (created) await logActivity(memberId, 'concert_planned', `hat ${event.title} geplant`)
    return ok(plan)
  } catch (err) {
    return errorResponse(err)
  }
}

export async function PUT(request: Request): Promise<Response> {
  const { data, error } = validate(concertJoinSchema, await request.json().catch(() => null))
  if (error !== undefined) return badRequest(error)

  try {
    const memberId = await currentMemberId(request)
    if (!memberId) return profileRequired()
    const plan = await setJoined(data.tmEventId, memberId, data.joined)
    return plan ? ok(plan) : notFound('Konzert nicht geplant')
  } catch (err) {
    return errorResponse(err)
  }
}

export async function DELETE(request: Request): Promise<Response> {
  const { data, error } = validate(eventSchema, { tmEventId: new URL(request.url).searchParams.get('tmEventId') })
  if (error !== undefined) return badRequest(error)

  try {
    if (!(await removePlan(data.tmEventId))) return notFound('Konzert nicht geplant')
    return ok(data)
  } catch (err) {
    return errorResponse(err)
  }
}
