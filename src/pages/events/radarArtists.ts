import type { ArtistTour, SpotifyArtist, TourDate } from '../../../shared/media.ts'

// Künstler im Tour-Radar: meistgehörte Künstler von Spotify und Lieblingskünstler

/** Rang bei Spotify (1 = meistgehört, null = nur Lieblingskünstler) und ob Lieblingskünstler */
export type RadarArtist = { artist: SpotifyArtist; rank: number | null; favorite: boolean }

/**
 * Links die meistgehörten Künstler nach Rang (auch wenn sie Lieblingskünstler sind),
 * rechts die übrigen Lieblingskünstler alphabetisch – jeder Künstler erscheint nur einmal.
 */
export function radarArtists(
  top: SpotifyArtist[],
  favorites: SpotifyArtist[],
): { detected: RadarArtist[]; favorites: RadarArtist[] } {
  const isFavorite = (artist: SpotifyArtist) => favorites.some((f) => f.id === artist.id)
  return {
    detected: top.map((artist, i) => ({ artist, rank: i + 1, favorite: isFavorite(artist) })),
    favorites: favorites
      .filter((f) => !top.some((t) => t.id === f.id))
      .sort((a, b) => a.name.localeCompare(b.name, 'de'))
      .map((artist) => ({ artist, rank: null, favorite: true })),
  }
}

/** Gleicher Name, auch wenn Leerzeichen oder Gross-/Kleinschreibung abweichen */
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/**
 * Konzerte eines Künstlers aus der Antwort des Tour-Radars.
 * null, wenn Ticketmaster für ihn nicht geantwortet hat oder er in der Antwort fehlt.
 */
export function datesOf(tours: ArtistTour[], name: string): TourDate[] | null {
  return tours.find((tour) => sameName(tour.artist, name))?.dates ?? null
}
