import { next } from '@vercel/functions'
import { readSession } from './lib/auth/token.js'
import { routeName } from './lib/routeName.js'

// Vercel Routing Middleware: prüft jede Anfrage an /api, bevor sie eine Function oder den CDN-Cache erreicht
//
//   /api/health, /api/session   frei (Healthcheck, Anmeldung selbst)
//   /api/members                gemeinsames Passwort nötig (Profilauswahl zeigt die Mitglieder)
//   alle übrigen                gemeinsames Passwort und gewähltes Profil nötig
//
// Weil die Middleware vor dem Cache läuft, sind auch zwischengespeicherte Antworten geschützt.
// Den Endpunkt bestimmt sie gleich wie der Router (lib/routeName.ts).

export const config = { matcher: ['/api/:path*'] }

const PUBLIC_ROUTES = new Set(['health', 'session'])
const ACCESS_ONLY_ROUTES = new Set(['members'])

function denied(error: string, status = 401): Response {
  return Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } })
}

export default async function middleware(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const name = routeName(url)
  if (!name) {
    console.warn('Middleware: unbekannter Endpunkt', url.pathname, [...url.searchParams.keys()])
    return denied('Unbekannter Endpunkt', 404)
  }
  if (PUBLIC_ROUTES.has(name)) return next()

  try {
    const session = await readSession(request)
    if (!session) return denied('Anmeldung erforderlich')
    if (!session.memberId && !ACCESS_ONLY_ROUTES.has(name)) return denied('Bitte zuerst ein Profil wählen')
    return next()
  } catch (err) {
    // z. B. SESSION_SECRET fehlt: lieber sperren als ungeschützt durchlassen
    console.error(err)
    return denied('Anmeldung nicht verfügbar', 500)
  }
}
