import { next } from '@vercel/functions'
import { readSession } from './lib/auth/token.js'

// Vercel Routing Middleware: prüft jede Anfrage an /api, bevor sie eine Function oder den CDN-Cache erreicht
//
//   /api/health, /api/session   frei (Healthcheck, Anmeldung selbst)
//   /api/members                Gruppen-Passwort nötig (Profilauswahl zeigt die Mitglieder)
//   alle übrigen                Gruppen-Passwort und gewähltes Profil nötig
//
// Weil die Middleware vor dem Cache läuft, sind auch zwischengespeicherte Antworten geschützt.

export const config = { matcher: ['/api/:path*'] }

const PUBLIC_PATHS = new Set(['/api/health', '/api/session'])
const ACCESS_ONLY_PATHS = new Set(['/api/members'])

function denied(error: string, status = 401): Response {
  return Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } })
}

export default async function middleware(request: Request): Promise<Response> {
  const path = new URL(request.url).pathname.replace(/\/$/, '')
  if (PUBLIC_PATHS.has(path)) return next()

  try {
    const session = await readSession(request)
    if (!session) return denied('Anmeldung erforderlich')
    if (!session.memberId && !ACCESS_ONLY_PATHS.has(path)) return denied('Bitte zuerst ein Profil wählen')
    return next()
  } catch (err) {
    // z. B. SESSION_SECRET fehlt: lieber sperren als ungeschützt durchlassen
    console.error(err)
    return denied('Anmeldung nicht verfügbar', 500)
  }
}
