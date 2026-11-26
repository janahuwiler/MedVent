import { Heart, Music, Search } from 'lucide-react'
import { AreaLayout } from '../../components/AreaLayout.tsx'
import { ArtistFavoritesContext, useLoadArtistFavorites } from '../../hooks/useArtistFavorites.ts'

// Bereich Musik mit Registern
// Die Register stehen in App.tsx

export function MusicPage() {
  const favorites = useLoadArtistFavorites()

  return (
    <ArtistFavoritesContext value={favorites}>
      <AreaLayout
        title="Musik"
        subtitle="Spotify"
        icon={Music}
        colorClass="text-area-music"
        borderClass="border-area-music"
        error={favorites.error}
        tabs={[
          { path: '', label: 'Suche', icon: Search },
          { path: 'favoriten', label: 'Favoriten', icon: Heart, count: favorites.artists?.length },
        ]}
      />
    </ArtistFavoritesContext>
  )
}
