import { type Db, MongoClient } from 'mongodb'

// Datenbankverbindung
//
// - Eine Verbindung pro Function-Instanz, über alle Aufrufe wiederverwendet.
// - Gecacht wird das Promise (nicht erst das fertige Db-Objekt): Kommen beim Kaltstart
//   mehrere Aufrufe gleichzeitig, entsteht trotzdem nur EIN MongoClient.
// - Datenbankname aus MONGODB_DB, damit Produktion und Test getrennt sind
//   (Vercel Production: medvent_prod, Preview und lokal: medvent_test). Kein Fallback,
//   damit nie versehentlich in eine falsche Datenbank geschrieben wird.

let client: MongoClient | null = null
let dbPromise: Promise<Db> | null = null

export function connectDb(uri = process.env.MONGODB_URI): Promise<Db> {
  if (!dbPromise) {
    const dbName = process.env.MONGODB_DB
    if (!uri) return Promise.reject(new Error('MONGODB_URI fehlt (siehe .env.example).'))
    if (!dbName) return Promise.reject(new Error('MONGODB_DB fehlt (siehe .env.example).'))

    client = new MongoClient(uri, {
      maxPoolSize: 5, // Atlas Free-Cluster: max. 500 Verbindungen insgesamt
      appName: 'medvent',
      ignoreUndefined: true, // undefined-Felder nicht als null speichern
    })
    dbPromise = client
      .connect()
      .then((c) => c.db(dbName))
      .catch((err: unknown) => {
        // Beim nächsten Aufruf neu versuchen statt den Fehler dauerhaft zu cachen
        client = null
        dbPromise = null
        throw err
      })
  }
  return dbPromise
}

/** Nur für Skripte (db:setup) – die Functions schliessen die Verbindung nie. */
export async function closeDb(): Promise<void> {
  await client?.close()
  client = null
  dbPromise = null
}
