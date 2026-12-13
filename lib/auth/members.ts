import type { Member } from '../../shared/auth.js'
import { connectDb } from '../db/db.js'
import { COLLECTIONS, type MemberDoc } from '../db/models.js'
import { hashPin, verifyPin } from './secrets.js'

// Mitglieder (Familie und Freunde) in der Datenbank: auflisten, anlegen, entfernen, PIN prüfen und ändern
// Nach aussen gehen nur id und name – PIN-Hash und Sperrdaten verlassen den Server nie.

/** Nach so vielen falschen PINs hintereinander wird das Profil gesperrt … */
export const MAX_PIN_ATTEMPTS = 5
/** … für diese Dauer */
export const PIN_LOCK_MINUTES = 15

/** Namen alphabetisch nach deutschen Regeln vergleichen, ohne Gross-/Kleinschreibung */
const COLLATION = { locale: 'de', strength: 2 }

async function collection() {
  return (await connectDb()).collection<MemberDoc>(COLLECTIONS.members)
}

const toMember = ({ id, name }: Pick<MemberDoc, 'id' | 'name'>): Member => ({ id, name })

/** Alle Mitglieder, alphabetisch */
export async function listMembers(): Promise<Member[]> {
  const docs = await (await collection())
    .find({}, { projection: { _id: 0, id: 1, name: 1 } })
    .collation(COLLATION)
    .sort({ name: 1 })
    .toArray()
  return docs.map(toMember)
}

export async function countMembers(): Promise<number> {
  return (await collection()).countDocuments()
}

export async function getMember(id: string): Promise<Member | null> {
  const doc = await (await collection()).findOne({ id }, { projection: { _id: 0, id: 1, name: 1 } })
  return doc ? toMember(doc) : null
}

/** Neues Mitglied; null, wenn der Name schon vergeben ist (Index name_unique) */
export async function createMember(name: string, pin: string): Promise<Member | null> {
  const doc: MemberDoc = {
    id: crypto.randomUUID(),
    name,
    pinHash: hashPin(pin),
    email: null,
    failedPinAttempts: 0,
    pinLockedUntil: null,
    createdAt: new Date(),
  }
  try {
    await (await collection()).insertOne(doc)
    return toMember(doc)
  } catch (err) {
    if ((err as { code?: number }).code === 11000) return null
    throw err
  }
}

/** Mitglied entfernen; true, wenn es existierte */
export async function removeMember(id: string): Promise<boolean> {
  const { deletedCount } = await (await collection()).deleteOne({ id })
  return deletedCount === 1
}

export type PinCheck =
  | { result: 'ok'; member: Member }
  | { result: 'wrong'; attemptsLeft: number }
  | { result: 'locked'; until: Date }
  | { result: 'unknown' }

/**
 * Prüft den PIN eines Mitglieds. Nach MAX_PIN_ATTEMPTS Fehlversuchen ist das Profil für
 * PIN_LOCK_MINUTES gesperrt – so lassen sich die 10 000 möglichen PINs nicht durchprobieren.
 */
export async function checkPin(id: string, pin: string, now = new Date()): Promise<PinCheck> {
  const members = await collection()
  const doc = await members.findOne({ id })
  if (!doc) return { result: 'unknown' }
  if (doc.pinLockedUntil && doc.pinLockedUntil > now) return { result: 'locked', until: doc.pinLockedUntil }

  if (verifyPin(pin, doc.pinHash)) {
    if (doc.failedPinAttempts > 0 || doc.pinLockedUntil) {
      await members.updateOne({ id }, { $set: { failedPinAttempts: 0, pinLockedUntil: null } })
    }
    return { result: 'ok', member: toMember(doc) }
  }

  // Nach einer abgelaufenen Sperre beginnt die Zählung von vorn
  const attempts = (doc.pinLockedUntil ? 0 : doc.failedPinAttempts) + 1
  if (attempts >= MAX_PIN_ATTEMPTS) {
    const until = new Date(now.getTime() + PIN_LOCK_MINUTES * 60_000)
    await members.updateOne({ id }, { $set: { failedPinAttempts: 0, pinLockedUntil: until } })
    return { result: 'locked', until }
  }
  await members.updateOne({ id }, { $set: { failedPinAttempts: attempts, pinLockedUntil: null } })
  return { result: 'wrong', attemptsLeft: MAX_PIN_ATTEMPTS - attempts }
}

/** Neuen PIN setzen (der bisherige ist vorher mit checkPin geprüft) */
export async function changePin(id: string, pin: string): Promise<void> {
  await (await collection()).updateOne(
    { id },
    { $set: { pinHash: hashPin(pin), failedPinAttempts: 0, pinLockedUntil: null } },
  )
}
