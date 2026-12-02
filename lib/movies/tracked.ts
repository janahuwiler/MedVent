import type { Movie, MovieList, TrackedMovie } from '../../shared/media.js'
import { connectDb } from '../db/db.js'
import { COLLECTIONS, type MovieDoc } from '../db/models.js'

// Favoriten und Watchlist in der Datenbank
//
//   Favoriten   persönlich: favoriteOf enthält die IDs aller Mitglieder, die den Titel gemerkt haben
//   Watchlist   gemeinsam für alle (Grundlage für die Abstimmung)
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
  return docs.map(({ movie, favoriteOf, isWatchlist }) => ({
    movie,
    // ?? []: Einträge vor der Umstellung (npm run db:setup) haben noch kein favoriteOf
    isFavorite: (favoriteOf ?? []).includes(memberId),
    isWatchlist,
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
      : { $set: { isWatchlist: false, updatedAt } }
  await (await collection()).updateOne({ tmdbId, type }, update)
}
