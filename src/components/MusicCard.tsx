import { Disc3, Heart, MicVocal } from 'lucide-react'
import { useState } from 'react'
import type { SpotifyAlbum, SpotifyArtist } from '../../shared/media.ts'
import { useArtistFavorites } from '../hooks/useArtistFavorites.ts'

// Karten für Musik: Künstler mit Herz für Favoriten, Album mit Künstler und Jahr
// Name bzw. Titel verlinkt auf Spotify.

/** Bild oder, ohne Bild bzw. wenn es nicht lädt, das Icon (rund für Künstler, eckig für Alben) */
function Cover({ src, round }: { src: string | null; round: boolean }) {
  const [failed, setFailed] = useState(false)
  const Icon = round ? MicVocal : Disc3

  return (
    <div
      className={`flex size-14 shrink-0 items-center justify-center overflow-hidden bg-area-music/10 ${
        round ? 'rounded-full' : 'rounded-lg'
      }`}
    >
      {src && !failed ? (
        <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover" />
      ) : (
        <Icon size={20} aria-hidden="true" className="text-area-music" />
      )}
    </div>
  )
}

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
      <Cover src={artist.imageUrl} round />
      <div className="min-w-0 flex-1">
        <Title text={artist.name} url={artist.url} />
        <p className="mt-0.5 text-xs text-muted-foreground">Künstler</p>
      </div>
      {showHeart && (
        <button
          type="button"
          disabled={!artists}
          aria-pressed={favorite}
          aria-label={`${artist.name} merken`}
          onClick={() => void toggle(artist.id)}
          className={`-m-1.5 shrink-0 p-1.5 transition-colors enabled:hover:text-favorite ${
            favorite ? 'text-favorite' : 'text-muted-foreground'
          }`}
        >
          <Heart size={16} aria-hidden="true" className={favorite ? 'fill-current' : ''} />
        </button>
      )}
    </article>
  )
}

export function AlbumCard({ album }: { album: SpotifyAlbum }) {
  const year = album.releaseDate.slice(0, 4)

  return (
    <article className={CARD_CLASS}>
      <Cover src={album.imageUrl} round={false} />
      <div className="min-w-0 flex-1">
        <Title text={album.title} url={album.url} />
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{[album.artist, year].filter(Boolean).join(' · ')}</p>
      </div>
    </article>
  )
}

/** Raster für Musik-Karten */
export const MUSIC_GRID_CLASS = 'grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3'
