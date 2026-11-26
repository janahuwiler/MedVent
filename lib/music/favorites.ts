import type { SpotifyArtist } from '../../shared/media.js'
import { connectDb } from '../db/db.js'
import { type ArtistFavoriteDoc, COLLECTIONS } from '../db/models.js'

// Künstler-Favoriten in der Datenbank – gemeinsam für alle
// Gespeichert wird eine Kopie des Künstlers, damit die Anzeige ohne Spotify auskommt

async function collection() {
  return (await connectDb()).collection<ArtistFavoriteDoc>(COLLECTIONS.artistFavorites)
}

/** Alle gemerkten Künstler, alphabetisch */
export async function listFavorites(): Promise<SpotifyArtist[]> {
  const docs = await (await collection()).find().sort({ 'artist.name': 1 }).toArray()
  return docs.map((doc) => doc.artist)
}

/** Künstler merken; ist er bereits gemerkt, wird die Kopie aktualisiert. */
export async function addFavorite(artist: SpotifyArtist): Promise<void> {
  await (await collection()).updateOne(
    { spotifyArtistId: artist.id },
    { $set: { artist, addedAt: new Date() } },
    { upsert: true },
  )
}

/** Künstler nicht mehr merken; ohne Wirkung, wenn er nicht gemerkt ist. */
export async function removeFavorite(spotifyArtistId: string): Promise<void> {
  await (await collection()).deleteOne({ spotifyArtistId })
}
