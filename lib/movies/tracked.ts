import type { Movie, MovieList, TrackedMovie } from '../../shared/media.js'
import { connectDb } from '../db/db.js'
import { COLLECTIONS, type MovieDoc } from '../db/models.js'

// Favoriten und Watchlist in der Datenbank – gemeinsam für alle
// Gespeichert wird eine Kopie des Films, damit die Anzeige ohne TMDB auskommt

const FIELDS = { favorite: 'isFavorite', watchlist: 'isWatchlist' } as const satisfies Record<MovieList, keyof MovieDoc>

async function collection() {
  return (await connectDb()).collection<MovieDoc>(COLLECTIONS.movies)
}

/** Alle Filme und Serien auf mindestens einer Liste, zuletzt geänderte zuerst */
export async function listTracked(): Promise<TrackedMovie[]> {
  const docs = await (await collection())
    // Ältere Einträge ohne Kopie werden ausgelassen
    .find({ movie: { $exists: true }, $or: [{ isFavorite: true }, { isWatchlist: true }] })
    .sort({ updatedAt: -1 })
    .toArray()
  return docs.map(({ movie, isFavorite, isWatchlist }) => ({ movie, isFavorite, isWatchlist }))
}

/** Film auf eine Liste setzen; die Kopie wird dabei aktualisiert. */
export async function addToList(movie: Movie, list: MovieList): Promise<void> {
  const other = list === 'favorite' ? FIELDS.watchlist : FIELDS.favorite
  await (await collection()).updateOne(
    { tmdbId: movie.id, type: movie.type },
    {
      $set: { movie, [FIELDS[list]]: true, updatedAt: new Date() },
      $setOnInsert: { [other]: false, votes: {} },
    },
    { upsert: true },
  )
}

/** Film von einer Liste nehmen; der Eintrag bleibt, weil er noch auf der anderen Liste stehen kann. */
export async function removeFromList(tmdbId: number, type: Movie['type'], list: MovieList): Promise<void> {
  await (await collection()).updateOne({ tmdbId, type }, { $set: { [FIELDS[list]]: false, updatedAt: new Date() } })
}
