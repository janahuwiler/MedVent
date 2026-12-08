import { Disc3, MicVocal } from 'lucide-react'
import type { SpotifyAlbum, SpotifyArtist } from '../../shared/media.ts'
import { useArtistFavorites } from '../hooks/useArtistFavorites.ts'
import { CoverImage } from './CoverImage.tsx'
import { FavoriteButton } from './FavoriteButton.tsx'

// Karten für Musik: Künstler mit Herz für Favoriten, Album mit Künstler und Jahr
// Name bzw. Titel verlinkt auf Spotify.

/** Name als Link zu Spotify; ohne Adresse nur Text */
function Title({ text, url }: { text: string; url: string }) {
  const title = (
    <h3 className="truncate text-sm font-semibold" title={text}>
      {text}
    </h3>
  )
  if (!url) return title
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="block hover:underline">
      {title}
      <span className="sr-only">(öffnet Spotify in neuem Tab)</span>
    </a>
  )
}

const CARD_CLASS = 'flex items-center gap-4 rounded-xl border border-border bg-card px-4 py-3'

export function ArtistCard({ artist }: { artist: SpotifyArtist }) {
  const { artists, error, isFavorite, toggle } = useArtistFavorites()
  const favorite = isFavorite(artist.id)
  // ohne Datenbank kein Herz
  const showHeart = artists || !error

  return (
    <article className={CARD_CLASS}>
      <CoverImage
        src={artist.imageUrl}
        icon={MicVocal}
        className="size-14 rounded-full bg-area-music/10"
        iconClassName="text-area-music"
      />
      <div className="min-w-0 flex-1">
        <Title text={artist.name} url={artist.url} />
        <p className="mt-0.5 text-xs text-muted-foreground">Künstler</p>
      </div>
      {showHeart && (
        <FavoriteButton
          label={`${artist.name} als Favorit speichern`}
          active={favorite}
          disabled={!artists}
          onToggle={() => void toggle(artist.id)}
          className="-m-1.5"
        />
      )}
    </article>
  )
}

export function AlbumCard({ album }: { album: SpotifyAlbum }) {
  const year = album.releaseDate.slice(0, 4)

  return (
    <article className={CARD_CLASS}>
      <CoverImage
        src={album.imageUrl}
        icon={Disc3}
        className="size-14 rounded-lg bg-area-music/10"
        iconClassName="text-area-music"
      />
      <div className="min-w-0 flex-1">
        <Title text={album.title} url={album.url} />
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{[album.artist, year].filter(Boolean).join(' · ')}</p>
      </div>
    </article>
  )
}

/** Raster für Musik-Karten */
export const MUSIC_GRID_CLASS = 'grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3'
