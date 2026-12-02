import type { Db } from 'mongodb'
import { type ArtistFavoriteDoc, COLLECTIONS, type EventFavoriteDoc, type MemberDoc, type MovieDoc } from './models.js'

// Einmalige Umstellung: Favoriten pro Mitglied (vorher gemeinsam für alle)
//
//   eventFavorites, artistFavorites   ohne memberId → memberId des angegebenen Profils
//   movies                            isFavorite: true → favoriteOf: [Profil], isFavorite: false → favoriteOf: []
//
// Ausgeführt von npm run db:setup; mehrfaches Ausführen ändert nichts mehr.

/** Altes Feld vor der Umstellung, nur noch für die Migration */
type LegacyMovieDoc = MovieDoc & { isFavorite?: boolean }

const WITHOUT_MEMBER = { memberId: { $exists: false } }

/** Bisherige Favoriten, die noch keinem Profil gehören */
export async function countUnassigned(db: Db): Promise<number> {
  const counts = await Promise.all([
    db.collection<EventFavoriteDoc>(COLLECTIONS.eventFavorites).countDocuments(WITHOUT_MEMBER),
    db.collection<ArtistFavoriteDoc>(COLLECTIONS.artistFavorites).countDocuments(WITHOUT_MEMBER),
    db.collection<LegacyMovieDoc>(COLLECTIONS.movies).countDocuments({ isFavorite: true }),
  ])
  return counts.reduce((sum, count) => sum + count, 0)
}

/** Filme, die kein Favorit waren: brauchen kein Profil, nur das neue Feld */
export async function migrateNonFavorites(db: Db): Promise<number> {
  const { modifiedCount } = await db
    .collection<LegacyMovieDoc>(COLLECTIONS.movies)
    .updateMany({ isFavorite: false }, { $set: { favoriteOf: [] }, $unset: { isFavorite: '' } })
  return modifiedCount
}

/** Bisherige Favoriten dem Profil mit diesem Namen zuordnen (Gross-/Kleinschreibung egal) */
export async function assignFavorites(db: Db, ownerName: string): Promise<{ owner: string; count: number }> {
  const members = db.collection<MemberDoc>(COLLECTIONS.members)
  const owner = await members.findOne({ name: ownerName }, { collation: { locale: 'de', strength: 2 } })
  if (!owner) {
    const names = (await members.find({}, { projection: { name: 1 } }).toArray()).map((m) => m.name)
    throw new Error(`Kein Profil «${ownerName}». Vorhanden: ${names.join(', ') || 'keine – zuerst in der App ein Profil anlegen'}`)
  }

  const results = await Promise.all([
    db.collection<EventFavoriteDoc>(COLLECTIONS.eventFavorites).updateMany(WITHOUT_MEMBER, { $set: { memberId: owner.id } }),
    db.collection<ArtistFavoriteDoc>(COLLECTIONS.artistFavorites).updateMany(WITHOUT_MEMBER, { $set: { memberId: owner.id } }),
    db
      .collection<LegacyMovieDoc>(COLLECTIONS.movies)
      .updateMany({ isFavorite: true }, { $set: { favoriteOf: [owner.id] }, $unset: { isFavorite: '' } }),
  ])
  return { owner: owner.name, count: results.reduce((sum, r) => sum + r.modifiedCount, 0) }
}
