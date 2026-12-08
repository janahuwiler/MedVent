import { Heart } from 'lucide-react'
import { ListHeader } from '../../components/ListHeader.tsx'
import { ArtistCard, MUSIC_GRID_CLASS } from '../../components/MusicCard.tsx'
import { EmptyState, LoadingLine } from '../../components/StatusMessage.tsx'
import { useArtistFavorites } from '../../hooks/useArtistFavorites.ts'

// Register «Favoriten» im Bereich Musik: als Favorit gespeicherte Künstler aus der Datenbank, alphabetisch
// Grundlage für den Tour-Radar bei den Events

export function MusicFavoritesTab() {
  const { artists, error } = useArtistFavorites()

  return (
    <>
      <ListHeader
        title="Deine Lieblingskünstler"
        hint="Manuell über Suche gespeichert"
        icon={Heart}
        colorClass="text-favorite"
        boxClass="border-favorite/20 bg-favorite/10"
        count={artists?.length}
      />
      {!artists && !error && <LoadingLine>Lade Favoriten…</LoadingLine>}
      {artists?.length === 0 && (
        <EmptyState>Noch keine Lieblingskünstler. Klicke auf das Herz in der Suche.</EmptyState>
      )}
      {artists && artists.length > 0 && (
        <ul className={MUSIC_GRID_CLASS}>
          {artists.map((artist) => (
            <li key={artist.id}>
              <ArtistCard artist={artist} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
