import { createContext, useContext, useState } from 'react'
import type { SpotifyArtist } from '../../shared/media.ts'
import { apiSend } from '../api/apiGet.ts'
import { useApi } from './useApi.ts'

// Favorisierte Künstler laden und ändern
//
// Die Musik-Seite lädt sie einmal (useLoadArtistFavorites) und stellt sie über den Context bereit.
// Zähler, Karten und Register lesen sie daraus (useArtistFavorites) und sind dadurch immer gleich aktuell.

const PATH = '/api/artist-favorites'

type ArtistFavorites = {
  /** null, solange die Favoriten nicht geladen sind */
  artists: SpotifyArtist[] | null
  /** Fehler beim Laden oder Speichern */
  error: string | null
  isFavorite: (id: string) => boolean
  toggle: (id: string) => Promise<void>
}

export const ArtistFavoritesContext = createContext<ArtistFavorites | null>(null)

export function useArtistFavorites(): ArtistFavorites {
  const favorites = useContext(ArtistFavoritesContext)
  if (!favorites) throw new Error('useArtistFavorites braucht den ArtistFavoritesContext (siehe MusicPage)')
  return favorites
}

export function useLoadArtistFavorites(): ArtistFavorites {
  const state = useApi<{ results: SpotifyArtist[] }>(PATH)
  const loaded = state.status === 'success' ? state.data.results : null
  // Liste nach einer Änderung, vorher gilt die geladene
  const [changed, setChanged] = useState<SpotifyArtist[] | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  const artists = changed ?? loaded
  const loadError = state.status === 'error' ? `Favoriten konnten nicht geladen werden: ${state.error}` : null

  function isFavorite(id: string) {
    return artists?.some((artist) => artist.id === id) ?? false
  }

  async function toggle(id: string) {
    setSaveError(null)
    try {
      const added = isFavorite(id) ? null : await apiSend<SpotifyArtist>('POST', PATH, { spotifyArtistId: id })
      if (!added) await apiSend('DELETE', `${PATH}?spotifyArtistId=${id}`)

      setChanged((current) => {
        const others = (current ?? loaded ?? []).filter((artist) => artist.id !== id)
        // alphabetisch, wie die Liste aus der Datenbank
        return added ? [...others, added].sort((a, b) => a.name.localeCompare(b.name, 'de')) : others
      })
    } catch {
      setSaveError('Favorit konnte nicht gespeichert werden.')
    }
  }

  return { artists, error: saveError ?? loadError, isFavorite, toggle }
}
