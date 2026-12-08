import type { Movie, MovieList, TrackedMovie, Vote } from '../../shared/media.js'
import { connectDb } from '../db/db.js'
import { COLLECTIONS, MEMBER_ID_PATTERN, type MovieDoc } from '../db/models.js'

// Favoriten und Watchlist in der Datenbank
//
//   Favoriten   persönlich: favoriteOf enthält die IDs aller Mitglieder, die den Titel gespeichert haben
//   Watchlist   gemeinsam für alle, mit einer Stimme pro Mitglied (votes)
//
// Gespeichert wird eine Kopie des Films, damit die Anzeige ohne TMDB auskommt.

async function collection() {
  return (await connectDb()).collection<MovieDoc>(COLLECTIONS.movies)
}

/** Eigene Favoriten und die gemeinsame Watchlist, zuletzt geänderte zuerst */
export async function listTracked(memberId: string): Promise<TrackedMovie[]> {
  const docs = await (await collection())
    // Ältere Einträge ohne Kopie werden ausgelassen
    .find({ movie: { $exists: true }, $or: [{ favoriteOf: memberId }, { isWatchlist: true }] })
    .sort({ updatedAt: -1 })
    .toArray()
  return docs.map(({ movie, favoriteOf, isWatchlist, votes }) => ({
    movie,
    isFavorite: favoriteOf.includes(memberId),
    isWatchlist,
    votes: votes ?? {},
  }))
}

/** Film auf eine Liste setzen; die Kopie wird dabei aktualisiert. */
export async function addToList(movie: Movie, list: MovieList, memberId: string): Promise<void> {
  const updatedAt = new Date()
  const update =
    list === 'favorite'
      ? {
          $addToSet: { favoriteOf: memberId },
          $set: { movie, updatedAt },
          $setOnInsert: { isWatchlist: false, votes: {} },
        }
      : {
          $set: { movie, isWatchlist: true, updatedAt },
          $setOnInsert: { favoriteOf: [], votes: {} },
        }
  await (await collection()).updateOne({ tmdbId: movie.id, type: movie.type }, update, { upsert: true })
}

/** Film von einer Liste nehmen; der Eintrag bleibt, weil er noch auf einer anderen Liste stehen kann. */
export async function removeFromList(tmdbId: number, type: Movie['type'], list: MovieList, memberId: string): Promise<void> {
  const updatedAt = new Date()
  const update =
    list === 'favorite'
      ? { $pull: { favoriteOf: memberId }, $set: { updatedAt } }
      : // wer den Titel später wieder auf die Watchlist setzt, stimmt neu ab
        { $set: { isWatchlist: false, votes: {}, updatedAt } }
  await (await collection()).updateOne({ tmdbId, type }, update)
}

/**
 * Stimme eines Mitglieds für einen Titel auf der Watchlist setzen; null nimmt sie zurück.
 * Liefert false, wenn der Titel nicht auf der Watchlist steht.
 */
/** Stimme setzen; liefert den Titel oder null, wenn er nicht auf der Watchlist steht */
export async function setVote(tmdbId: number, type: Movie['type'], memberId: string, vote: Vote | null): Promise<string | null> {
  // memberId wird Teil des Feldnamens (votes.<id>): Punkt oder $ dürfen nie vorkommen
  if (!new RegExp(MEMBER_ID_PATTERN).test(memberId)) throw new Error('Ungültige Mitglieds-ID')
  // updatedAt bleibt: eine Stimme soll die Reihenfolge der Watchlist nicht ändern
  const doc = await (await collection()).findOneAndUpdate(
    { tmdbId, type, isWatchlist: true },
    { $set: { [`votes.${memberId}`]: vote } },
    { projection: { 'movie.title': 1 } },
  )
  return doc?.movie.title ?? null
}
