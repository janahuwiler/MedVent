import type { Activity, ActivityType } from '../../shared/media.js'
import { connectDb } from '../db/db.js'
import { type ActivityDoc, COLLECTIONS } from '../db/models.js'

// Verlauf fürs Dashboard
//
// Gemeinsames (Watchlist, Stimmen, Kinobesuche) sehen alle, gespeicherte Favoriten nur die Person selbst.

/** Aktivitäten, die alle Mitglieder sehen */
const SHARED_TYPES: ActivityType[] = ['movie_watchlist', 'movie_vote_up', 'movie_vote_down', 'appointment_created', 'concert_planned']

/** so viele Einträge zeigt das Dashboard */
const RECENT_LIMIT = 5

async function collection() {
  return (await connectDb()).collection<ActivityDoc>(COLLECTIONS.activities)
}

/**
 * Aktivität festhalten. Schlägt das fehl, wird es nur protokolliert:
 */
export async function logActivity(memberId: string, type: ActivityType, text: string): Promise<void> {
  try {
    await (await collection()).insertOne({ type, memberId, text, createdAt: new Date() })
  } catch (err) {
    console.error('Aktivität nicht gespeichert:', err)
  }
}

/** Neueste Aktivitäten, die dieses Mitglied sehen darf */
export async function listRecent(memberId: string, limit = RECENT_LIMIT): Promise<Activity[]> {
  const docs = await (await collection())
    .find({ $or: [{ type: { $in: SHARED_TYPES } }, { memberId }] })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray()
  return docs.map(({ _id, type, memberId: by, text, createdAt }) => ({
    id: _id.toHexString(),
    type,
    memberId: by ?? null,
    text,
    createdAt: createdAt.toISOString(),
  }))
}
