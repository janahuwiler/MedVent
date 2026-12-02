import { readSession } from './token.js'

// Gewähltes Profil einer Anfrage – für persönliche Daten wie Favoriten und die Spotify-Verbindung

/** ID des gewählten Profils; null ohne Anmeldung oder ohne Profil */
export async function currentMemberId(request: Request): Promise<string | null> {
  return (await readSession(request))?.memberId ?? null
}

/** Antwort ohne gewähltes Profil */
export function profileRequired(): Response {
  return Response.json({ error: 'Bitte zuerst ein Profil wählen' }, { status: 401, headers: { 'Cache-Control': 'no-store' } })
}
