import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

// Gemeinsames Passwort prüfen und PINs sicher speichern
//
// PINs werden nie im Klartext gespeichert, sondern mit scrypt gehasht
const KEY_LENGTH = 32

/** Vergleicht das eingegebene mit dem gemeinsamen Passwort aus APP_PASSWORD */
export function isAppPassword(input: string): boolean {
  const password = process.env.APP_PASSWORD
  if (!password) throw new Error('APP_PASSWORD fehlt (siehe .env.example).')
  // Hashes haben immer dieselbe Länge
  const digest = (value: string) => createHash('sha256').update(value).digest()
  return timingSafeEqual(digest(input), digest(password))
}

/** Hash eines PINs */
export function hashPin(pin: string): string {
  const salt = randomBytes(16)
  return `scrypt$${salt.toString('base64url')}$${scryptSync(pin, salt, KEY_LENGTH).toString('base64url')}`
}

/** Prüft einen PIN gegen den gespeicherten Hash */
export function verifyPin(pin: string, stored: string): boolean {
  const [algorithm, salt, hash] = stored.split('$')
  if (algorithm !== 'scrypt' || !salt || !hash) return false
  const expected = Buffer.from(hash, 'base64url')
  const actual = scryptSync(pin, Buffer.from(salt, 'base64url'), expected.length)
  return timingSafeEqual(actual, expected)
}
