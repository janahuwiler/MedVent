import { cookieHeader, readCookie } from '../cookies.js'

// Sitzung im Browser: ein signiertes, HttpOnly-Cookie
//
// Inhalt: gewähltes Profil und Ausstellungszeit. Die Signatur (HMAC-SHA256) verhindert,
// dass jemand das Cookie verändert, z. B. ein anderes Profil einträgt.
// Der Schlüssel enthält das gemeinsame Passwort: Wird es geändert, sind alle Sitzungen ungültig.

export const SESSION_COOKIE = 'medvent_session'
/** Sitzung gilt 180 Tage, danach ist das gemeinsame Passwort erneut nötig */
export const SESSION_MAX_AGE = 180 * 24 * 60 * 60

export type Session = {
  /** gewähltes Profil, null = nur Zugang */
  memberId: string | null
  /** Ausstellungszeit in Sekunden seit 1970 */
  issuedAt: number
}

const encoder = new TextEncoder()

function base64url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64url')
}

async function signingKey(): Promise<CryptoKey> {
  const secret = process.env.SESSION_SECRET
  const password = process.env.APP_PASSWORD
  if (!secret || !password) throw new Error('SESSION_SECRET oder APP_PASSWORD fehlt (siehe .env.example).')
  return crypto.subtle.importKey('raw', encoder.encode(`${secret}:${password}`), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ])
}

/** Signiertes Token */
export async function createToken(memberId: string | null, now = Date.now()): Promise<string> {
  const session: Session = { memberId, issuedAt: Math.floor(now / 1000) }
  const payload = base64url(encoder.encode(JSON.stringify(session)))
  const signature = await crypto.subtle.sign('HMAC', await signingKey(), encoder.encode(payload))
  return `${payload}.${base64url(new Uint8Array(signature))}`
}

/** Prüft Signatur und Alter; null bei fehlendem, verändertem oder abgelaufenem Token */
export async function readToken(token: string | null, now = Date.now()): Promise<Session | null> {
  const [payload, signature, extra] = (token ?? '').split('.')
  if (!payload || !signature || extra !== undefined) return null

  // verify vergleicht in konstanter Zeit – die Signatur lässt sich nicht Zeichen für Zeichen erraten
  const valid = await crypto.subtle.verify(
    'HMAC',
    await signingKey(),
    Buffer.from(signature, 'base64url'),
    encoder.encode(payload),
  )
  if (!valid) return null

  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Session
    if (typeof session.issuedAt !== 'number' || now / 1000 - session.issuedAt > SESSION_MAX_AGE) return null
    return { memberId: typeof session.memberId === 'string' ? session.memberId : null, issuedAt: session.issuedAt }
  } catch {
    return null
  }
}

/** Sitzung aus dem Cookie der Anfrage */
export function readSession(request: Request): Promise<Session | null> {
  return readToken(readCookie(request, SESSION_COOKIE))
}

/** Set-Cookie für eine neue Sitzung (Zugang, optional mit Profil) */
export async function sessionCookie(request: Request, memberId: string | null): Promise<string> {
  return cookieHeader(request, SESSION_COOKIE, await createToken(memberId), SESSION_MAX_AGE)
}

/** Set-Cookie, das die Sitzung löscht (Abmelden) */
export function clearSessionCookie(request: Request): string {
  return cookieHeader(request, SESSION_COOKIE, '', 0)
}
