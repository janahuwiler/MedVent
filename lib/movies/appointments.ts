import { ObjectId } from 'mongodb'
import type { Appointment } from '../../shared/media.js'
import { connectDb } from '../db/db.js'
import { type AppointmentDoc, COLLECTIONS } from '../db/models.js'

// Geplante Kinobesuche in der Datenbank – gemeinsam für alle

async function collection() {
  return (await connectDb()).collection<AppointmentDoc>(COLLECTIONS.appointments)
}

/** Heutiges Datum in der Schweiz als YYYY-MM-DD */
export function todayInSwitzerland(now = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich' }).format(now)
}

function toAppointment({ _id, ...doc }: AppointmentDoc): Appointment {
  return { id: _id!.toHexString(), ...doc, memberIds: [...new Set(doc.memberIds)] }
}

/** Kinobesuche ab heute, der nächste zuerst */
export async function listUpcoming(today = todayInSwitzerland()): Promise<Appointment[]> {
  const docs = await (await collection()).find({ date: { $gte: today } }).sort({ date: 1, time: 1 }).toArray()
  return docs.map(toAppointment)
}

export async function createAppointment(input: Omit<AppointmentDoc, '_id'>): Promise<Appointment> {
  const doc = { ...input, memberIds: [...new Set(input.memberIds)] }
  const { insertedId } = await (await collection()).insertOne(doc)
  return toAppointment({ _id: insertedId, ...doc })
}

/** Mitglied zu einem Kinobesuch hinzufügen oder austragen */
export async function setJoined(id: string, memberId: string, joined: boolean): Promise<Appointment | null> {
  const update = joined ? { $addToSet: { memberIds: memberId } } : { $pull: { memberIds: memberId } }
  const doc = await (await collection()).findOneAndUpdate({ _id: new ObjectId(id) }, update, { returnDocument: 'after' })
  return doc ? toAppointment(doc) : null
}

/** Kinobesuch löschen */
export async function removeAppointment(id: string): Promise<boolean> {
  const { deletedCount } = await (await collection()).deleteOne({ _id: new ObjectId(id) })
  return deletedCount > 0
}
