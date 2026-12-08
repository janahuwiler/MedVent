import type { SpotifyArtist } from '../../shared/media.js'
import { connectDb } from '../db/db.js'
import { type ArtistFavoriteDoc, COLLECTIONS } from '../db/models.js'

// Künstler-Favoriten in der Datenbank – pro Mitglied
// Gespeichert wird eine Kopie des Künstlers, damit die Anzeige ohne Spotify auskommt

async function collection() {
  return (await connectDb()).collection<ArtistFavoriteDoc>(COLLECTIONS.artistFavorites)
}

/** Gespeicherte Künstler des Mitglieds */
export async function listFavorites(memberId: string): Promise<SpotifyArtist[]> {
  const docs = await (await collection()).find({ memberId }).sort({ 'artist.name': 1 }).toArray()
  return docs.map((doc) => doc.artist)
}

/** Künstler speichern */
export async function addFavorite(memberId: string, artist: SpotifyArtist): Promise<void> {
  await (await collection()).updateOne(
    { memberId, spotifyArtistId: artist.id },
    { $set: { artist, addedAt: new Date() } },
    { upsert: true },
  )
}

/** Künstler nicht mehr speichern */
export async function removeFavorite(memberId: string, spotifyArtistId: string): Promise<void> {
  await (await collection()).deleteOne({ memberId, spotifyArtistId })
}
