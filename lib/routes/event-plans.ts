import { logActivity } from '../activities/activities.js'
import { currentMemberId, profileRequired } from '../auth/currentMember.js'
import { listPlans, planEvent, removePlan, setJoined } from '../events/plans.js'
import { getEvent } from '../events/ticketmaster.js'
import { badRequest, errorResponse, notFound, ok } from '../http.js'
import { todayInSwitzerland } from '../movies/appointments.js'
import { eventJoinSchema, eventSchema, validate } from '../validation.js'

// Event-Planer: geplante Events, gemeinsam für alle
//
//   GET    /api/event-plans                                    → { results: EventPlan[] }, ab heute
//   POST   /api/event-plans   { "tmEventId": "<id>" }          planen bzw. mitkommen → EventPlan
//   PUT    /api/event-plans   { "tmEventId": "<id>", "joined": true|false }
//                                                                eigene Teilnahme ein- oder austragen → EventPlan
//   DELETE /api/event-plans?tmEventId=<id>                     → { tmEventId }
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
    const { plan, created } = await planEvent(memberId, event)
    if (created) await logActivity(memberId, 'event_planned', `hat ${event.title} geplant`)
    return ok(plan)
  } catch (err) {
    return errorResponse(err)
  }
}

export async function PUT(request: Request): Promise<Response> {
  const { data, error } = validate(eventJoinSchema, await request.json().catch(() => null))
  if (error !== undefined) return badRequest(error)

  try {
    const memberId = await currentMemberId(request)
    if (!memberId) return profileRequired()
    const plan = await setJoined(data.tmEventId, memberId, data.joined)
    return plan ? ok(plan) : notFound('Event nicht geplant')
  } catch (err) {
    return errorResponse(err)
  }
}

export async function DELETE(request: Request): Promise<Response> {
  const { data, error } = validate(eventSchema, { tmEventId: new URL(request.url).searchParams.get('tmEventId') })
  if (error !== undefined) return badRequest(error)

  try {
    if (!(await removePlan(data.tmEventId))) return notFound('Event nicht geplant')
    return ok(data)
  } catch (err) {
    return errorResponse(err)
  }
}
