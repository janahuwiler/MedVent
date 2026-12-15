import type { EventPlan, TmEvent } from '../../shared/media.js'
import { connectDb } from '../db/db.js'
import { COLLECTIONS, type EventPlanDoc } from '../db/models.js'

// Geplante Events in der Datenbank

async function collection() {
  return (await connectDb()).collection<EventPlanDoc>(COLLECTIONS.eventPlans)
}

function toPlan({ tmEventId, event, memberIds }: EventPlanDoc): EventPlan {
  return { id: tmEventId, event, memberIds }
}

/** Events ab heute */
export async function listPlans(today: string): Promise<EventPlan[]> {
  const docs = await (await collection())
    .find({ $or: [{ 'event.date': { $gte: today } }, { 'event.date': '' }] })
    .sort({ 'event.date': 1, 'event.time': 1 })
    .toArray()
  return docs.map(toPlan)
}

/** Event planen oder bei einem geplanten mitkommen */
export async function planEvent(memberId: string, event: TmEvent): Promise<{ plan: EventPlan; created: boolean }> {
  const result = await (await collection()).findOneAndUpdate(
    { tmEventId: event.id },
    { $set: { event }, $addToSet: { memberIds: memberId }, $setOnInsert: { createdAt: new Date() } },
    { upsert: true, returnDocument: 'after', includeResultMetadata: true },
  )
  return { plan: toPlan(result.value!), created: !result.lastErrorObject?.updatedExisting }
}

/** Mitglied zu einem geplanten Event hinzufügen oder austragen */
export async function setJoined(tmEventId: string, memberId: string, joined: boolean): Promise<EventPlan | null> {
  const update = joined ? { $addToSet: { memberIds: memberId } } : { $pull: { memberIds: memberId } }
  const doc = await (await collection()).findOneAndUpdate({ tmEventId }, update, { returnDocument: 'after' })
  return doc ? toPlan(doc) : null
}

/** Plan löschen */
export async function removePlan(tmEventId: string): Promise<boolean> {
  const { deletedCount } = await (await collection()).deleteOne({ tmEventId })
  return deletedCount > 0
}
