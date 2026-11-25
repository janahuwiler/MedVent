import { connectDb } from '../db/db.js'
import { COLLECTIONS, type EventFavoriteDoc } from '../db/models.js'

// Event-Favoriten in der Datenbank – gemeinsam für alle
// Gespeichert wird nur die Ticketmaster-ID, die Eventdaten werden live geladen

async function collection() {
  return (await connectDb()).collection<EventFavoriteDoc>(COLLECTIONS.eventFavorites)
}

/** IDs aller gemerkten Events, zuletzt gemerkte zuerst */
export async function listFavoriteIds(): Promise<string[]> {
  const docs = await (await collection()).find().sort({ addedAt: -1 }).toArray()
  return docs.map((doc) => doc.tmEventId)
}

/** Event merken; ist es bereits gemerkt, bleibt der Eintrag unverändert. */
export async function addFavorite(tmEventId: string): Promise<void> {
  await (await collection()).updateOne({ tmEventId }, { $setOnInsert: { addedAt: new Date() } }, { upsert: true })
}

/** Event nicht mehr merken; ohne Wirkung, wenn es nicht gemerkt ist. */
export async function removeFavorite(tmEventId: string): Promise<void> {
  await (await collection()).deleteOne({ tmEventId })
}
