import type { TmEvent } from '../../shared/media.js'
import { connectDb } from '../db/db.js'
import { COLLECTIONS, type EventFavoriteDoc } from '../db/models.js'

// Event-Favoriten in der Datenbank – pro Mitglied
// Gespeichert wird eine Kopie des Events, damit die Anzeige ohne Ticketmaster auskommt

async function collection() {
  return (await connectDb()).collection<EventFavoriteDoc>(COLLECTIONS.eventFavorites)
}

/** Gemerkte Events des Mitglieds, nach Datum sortiert */
export async function listFavorites(memberId: string): Promise<TmEvent[]> {
  // Ältere Einträge ohne Kopie werden ausgelassen
  const docs = await (await collection()).find({ memberId, event: { $exists: true } }).sort({ 'event.date': 1 }).toArray()
  return docs.map((doc) => doc.event)
}

/** Event merken; ist es bereits gemerkt, wird die Kopie aktualisiert. */
export async function addFavorite(memberId: string, event: TmEvent): Promise<void> {
  await (await collection()).updateOne(
    { memberId, tmEventId: event.id },
    { $set: { event, addedAt: new Date() } },
    { upsert: true },
  )
}

/** Event nicht mehr merken; ohne Wirkung, wenn es nicht gemerkt ist. */
export async function removeFavorite(memberId: string, tmEventId: string): Promise<void> {
  await (await collection()).deleteOne({ memberId, tmEventId })
}
