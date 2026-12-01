import { changePin, checkPin, countMembers, createMember, listMembers, removeMember } from '../lib/auth/members.js'
import { readSession } from '../lib/auth/token.js'
import { badRequest, errorResponse, notFound, ok } from '../lib/http.js'
import { changePinSchema, newMemberSchema, validate } from '../lib/validation.js'

// Familienmitglieder verwalten
//
//   GET    /api/members                                          → { results: Member[] }  für «Wer bist du?»
//   POST   /api/members  { "name": "…", "pin": "1234" }          Mitglied hinzufügen → Member
//   PUT    /api/members  { "currentPin": "…", "newPin": "…" }    eigenen PIN ändern → { ok: true }
//   DELETE /api/members?id=<id>                                  Mitglied entfernen → { id }
//
// Die Middleware verlangt hier nur das Gruppen-Passwort, damit die Profilauswahl die Mitglieder
// anzeigen kann. Ändern darf nur, wer ein Profil gewählt hat – mit einer Ausnahme: Gibt es noch
// kein einziges Mitglied, darf das erste Profil direkt nach dem Gruppen-Passwort angelegt werden.

const forbidden = (message = 'Bitte zuerst ein Profil wählen') => Response.json({ error: message }, { status: 403 })

/** Gewähltes Profil der Sitzung, null ohne Profil */
async function currentMemberId(request: Request): Promise<string | null> {
  return (await readSession(request))?.memberId ?? null
}

export async function GET(): Promise<Response> {
  try {
    return ok({ results: await listMembers() })
  } catch (err) {
    return errorResponse(err)
  }
}

export async function POST(request: Request): Promise<Response> {
  const { data, error } = validate(newMemberSchema, await request.json().catch(() => null))
  if (error !== undefined) return badRequest(error)

  try {
    if (!(await currentMemberId(request)) && (await countMembers()) > 0) return forbidden()
    const member = await createMember(data.name, data.pin)
    if (!member) return Response.json({ error: `Der Name «${data.name}» ist bereits vergeben` }, { status: 409 })
    return ok(member)
  } catch (err) {
    return errorResponse(err)
  }
}

export async function PUT(request: Request): Promise<Response> {
  const { data, error } = validate(changePinSchema, await request.json().catch(() => null))
  if (error !== undefined) return badRequest(error)

  try {
    const memberId = await currentMemberId(request)
    if (!memberId) return forbidden()

    const check = await checkPin(memberId, data.currentPin)
    if (check.result === 'wrong') return badRequest('Der bisherige PIN stimmt nicht')
    if (check.result === 'locked') return Response.json({ error: 'Zu viele Versuche, bitte später erneut versuchen' }, { status: 429 })
    if (check.result === 'unknown') return notFound('Profil nicht gefunden')

    await changePin(memberId, data.newPin)
    return ok({ ok: true })
  } catch (err) {
    return errorResponse(err)
  }
}

export async function DELETE(request: Request): Promise<Response> {
  const id = new URL(request.url).searchParams.get('id')
  if (!id) return badRequest('id fehlt')

  try {
    const memberId = await currentMemberId(request)
    if (!memberId) return forbidden()
    if (id === memberId) return badRequest('Das eigene Profil kann nicht entfernt werden')
    if (!(await removeMember(id))) return notFound('Profil nicht gefunden')
    return ok({ id })
  } catch (err) {
    return errorResponse(err)
  }
}
