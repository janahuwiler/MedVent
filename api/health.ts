import { connectDb } from '../lib/db/db.js'

// GET /api/health –> prüft die DB-Verbindung
// Gibt nie den Connection String oder Fehlerdetails an den Client zurück
export async function GET(): Promise<Response> {
  const started = Date.now()
  try {
    const db = await connectDb()
    await db.command({ ping: 1 })
    return Response.json({ status: 'ok', database: db.databaseName, ms: Date.now() - started })
  } catch (err) {
    console.error('DB-Healthcheck fehlgeschlagen', err)
    return Response.json({ status: 'error', message: 'Datenbank nicht erreichbar' }, { status: 503 })
  }
}
