import type { SessionInfo } from '../shared/auth.js'
import { checkPin, getMember } from '../lib/auth/members.js'
import { isAppPassword } from '../lib/auth/secrets.js'
import { clearSessionCookie, readSession, sessionCookie } from '../lib/auth/token.js'
import { badRequest, errorResponse } from '../lib/http.js'
import { passwordSchema, profileSchema, validate } from '../lib/validation.js'

// Anmeldung
//
//   GET    /api/session                                  → { access, member }  Stand der Anmeldung
//   POST   /api/session  { "password": "…" }             Gruppen-Passwort → Zugang
//   PUT    /api/session  { "memberId": "…", "pin": "…" }  Profil wählen (Zugang nötig)
//   DELETE /api/session                                  Profil verlassen, Zugang bleibt («Profil wechseln»)
//   DELETE /api/session?scope=all                        ganz abmelden
//
// Die Sitzung steht in einem signierten HttpOnly-Cookie (lib/auth/token.ts).
// Diese Adresse ist von der Middleware ausgenommen und prüft selbst.

/** Wartezeit nach einem falschen Passwort – bremst automatisches Durchprobieren */
export const WRONG_PASSWORD_DELAY_MS = 1000

function json(body: unknown, status = 200, cookie?: string): Response {
  const headers = new Headers({ 'Cache-Control': 'private, no-store' })
  if (cookie) headers.append('Set-Cookie', cookie)
  return Response.json(body, { status, headers })
}

const sessionInfo = (info: SessionInfo, cookie?: string) => json(info, 200, cookie)

export async function GET(request: Request): Promise<Response> {
  try {
    const session = await readSession(request)
    if (!session) return sessionInfo({ access: false, member: null })
    if (!session.memberId) return sessionInfo({ access: true, member: null })

    // Profil inzwischen entfernt: zurück zur Profilauswahl
    const member = await getMember(session.memberId)
    if (!member) return sessionInfo({ access: true, member: null }, await sessionCookie(request, null))
    return sessionInfo({ access: true, member })
  } catch (err) {
    return errorResponse(err)
  }
}

export async function POST(request: Request): Promise<Response> {
  const { data, error } = validate(passwordSchema, await request.json().catch(() => null))
  if (error !== undefined) return badRequest(error)

  try {
    if (!isAppPassword(data.password)) {
      await new Promise((resolve) => setTimeout(resolve, WRONG_PASSWORD_DELAY_MS))
      return json({ error: 'Falsches Passwort' }, 401)
    }
    return sessionInfo({ access: true, member: null }, await sessionCookie(request, null))
  } catch (err) {
    return errorResponse(err)
  }
}

export async function PUT(request: Request): Promise<Response> {
  const { data, error } = validate(profileSchema, await request.json().catch(() => null))
  if (error !== undefined) return badRequest(error)

  try {
    if (!(await readSession(request))) return json({ error: 'Anmeldung erforderlich' }, 401)

    const check = await checkPin(data.memberId, data.pin)
    switch (check.result) {
      case 'ok':
        return sessionInfo({ access: true, member: check.member }, await sessionCookie(request, check.member.id))
      case 'wrong':
        return json({ error: `Falscher PIN. Noch ${check.attemptsLeft} Versuche.` }, 401)
      case 'locked': {
        const minutes = Math.max(1, Math.ceil((check.until.getTime() - Date.now()) / 60_000))
        return json({ error: `Zu viele Versuche. Bitte in ${minutes} Minuten erneut versuchen.` }, 429)
      }
      case 'unknown':
        return json({ error: 'Profil nicht gefunden' }, 404)
    }
  } catch (err) {
    return errorResponse(err)
  }
}

export async function DELETE(request: Request): Promise<Response> {
  try {
    if (new URL(request.url).searchParams.get('scope') === 'all') {
      return sessionInfo({ access: false, member: null }, clearSessionCookie(request))
    }
    const access = (await readSession(request)) !== null
    return sessionInfo({ access, member: null }, access ? await sessionCookie(request, null) : undefined)
  } catch (err) {
    return errorResponse(err)
  }
}
