import { Heart, Music, Search } from 'lucide-react'
import { AreaLayout } from '../../components/AreaLayout.tsx'
import { type SpotifyMe, SpotifyConnection } from '../../components/SpotifyConnection.tsx'
import { useApi } from '../../hooks/useApi.ts'
import { ArtistFavoritesContext, useLoadArtistFavorites } from '../../hooks/useArtistFavorites.ts'

// Bereich Musik mit Registern
// Die Register stehen in App.tsx; darüber die Spotify-Verbindung (sonst nur im Tour-Radar zu finden)

export function MusicPage() {
  const favorites = useLoadArtistFavorites()
  const me = useApi<SpotifyMe>('/api/spotify-me')

  return (
    <ArtistFavoritesContext value={favorites}>
      <AreaLayout
        title="Musik"
        subtitle="Spotify"
        icon={Music}
        colorClass="text-area-music"
        borderClass="border-area-music"
        error={favorites.error}
        notice={
          <SpotifyConnection
            me={me}
            from="musik"
            connectedText="Mit Spotify verbunden"
            disconnectedText="Verbinde Spotify, damit der Tour-Radar deine meistgehörten Künstler automatisch erkennt."
          />
        }
        tabs={[
          { path: '', label: 'Suche', icon: Search },
          { path: 'favoriten', label: 'Favoriten', icon: Heart, count: favorites.artists?.length },
        ]}
      />
    </ArtistFavoritesContext>
  )
}
