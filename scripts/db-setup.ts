import type { Db } from 'mongodb'
import { closeDb, connectDb } from '../lib/db/db.js'
import { INDEXES } from '../lib/db/indexes.js'
import { assignFavorites, countUnassigned, migrateNonFavorites } from '../lib/db/migrate.js'
import { COLLECTIONS, type CollectionName } from '../lib/db/models.js'
import { VALIDATORS } from '../lib/db/schema.js'
import { buildSeed } from '../lib/db/seedData.js'

// Datenbank einrichten
//
//   npm run db:setup   → Collections, Validierung und Indizes anlegen bzw. aktualisieren
//   npm run db:seed    → zusätzlich Testdaten einspielen (nur in einer Test-Datenbank)
//   npm run db:setup -- --owner <Name>
//                      → zusätzlich bisherige Favoriten (vor «Favoriten pro Mitglied») diesem Profil zuordnen
//
// Zieldatenbank: MONGODB_DB
// Verbindet mit MONGODB_ADMIN_URI (Benutzer mit dbAdmin, nötig für collMod/createIndex),
// sonst mit MONGODB_URI.

const withSeed = process.argv.includes('--seed')
const ownerIndex = process.argv.indexOf('--owner')
const owner = ownerIndex >= 0 ? process.argv[ownerIndex + 1] : undefined

async function setupCollections(db: Db): Promise<void> {
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name))

  for (const name of Object.keys(COLLECTIONS) as CollectionName[]) {
    // moderate: prüft neue Dokumente und Änderungen an gültigen Dokumenten.
    // Bestehende, (noch) ungültige Altdaten blockieren die App dadurch nicht.
    const options = { validator: VALIDATORS[name], validationLevel: 'moderate', validationAction: 'error' } as const
    if (existing.has(name)) {
      await db.command({ collMod: name, ...options })
      console.log(`↻ ${name}: Validierung aktualisiert`)
    } else {
      await db.createCollection(name, options)
      console.log(`+ ${name}: angelegt`)
    }

    // Indizes, die nicht mehr in indexes.ts stehen, entfernen (z. B. nach einer Umbenennung)
    const wanted = new Set(INDEXES[name].map((i) => i.options.name))
    for (const { name: indexName } of await db.collection(name).listIndexes().toArray()) {
      if (indexName !== '_id_' && !wanted.has(indexName)) {
        await db.collection(name).dropIndex(indexName)
        console.log(`  Index ${indexName} entfernt`)
      }
    }

    for (const { key, options: indexOptions } of INDEXES[name]) {
      try {
        await db.collection(name).createIndex(key, indexOptions)
        console.log(`  Index ${indexOptions.name}`)
      } catch (err) {
        if ((err as { code?: number }).code === 11000) {
          throw new Error(
            `Index ${indexOptions.name} in ${name} nicht möglich: Es gibt bereits doppelte Einträge. Duplikate zuerst entfernen.`,
          )
        }
        throw err
      }
    }
  }
}

async function migrateFavorites(db: Db): Promise<void> {
  const migrated = await migrateNonFavorites(db)
  if (migrated) console.log(`↻ movies: ${migrated} Filme ohne Favorit umgestellt`)

  if (owner) {
    const { owner: name, count } = await assignFavorites(db, owner)
    console.log(`↻ ${count} bisherige Favoriten ${name} zugeordnet`)
    return
  }
  const unassigned = await countUnassigned(db)
  if (unassigned) {
    console.log(`! ${unassigned} bisherige Favoriten gehören noch keinem Profil – mit «npm run db:setup -- --owner <Name>» zuordnen`)
  }
}

async function seedTestData(db: Db): Promise<void> {
  if (!db.databaseName.includes('test')) {
    throw new Error(`Testdaten nur in eine Test-Datenbank (Name mit "test"), nicht in "${db.databaseName}".`)
  }
  const data = buildSeed()
  for (const name of Object.keys(data) as CollectionName[]) {
    const docs = data[name]
    await db.collection(name).deleteMany({})
    if (docs.length) await db.collection(name).insertMany(docs as never[])
    console.log(`  ${name}: ${docs.length} Testdokumente`)
  }
  console.log('✓ Testdaten eingespielt')
}

try {
  const db = await connectDb(process.env.MONGODB_ADMIN_URI || process.env.MONGODB_URI)
  console.log(`Datenbank: ${db.databaseName}`)
  await setupCollections(db)
  await migrateFavorites(db)
  if (withSeed) await seedTestData(db)
} catch (err) {
  console.error('✗', err instanceof Error ? err.message : err)
  process.exitCode = 1
} finally {
  await closeDb()
}
