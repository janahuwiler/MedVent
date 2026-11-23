import { Clapperboard, Disc3, type LucideIcon, MicVocal, Music, Ticket, Tv } from 'lucide-react'
import type { MediaKind, MediaSource, MediaSummary } from '../../shared/media.ts'

// Darstellung pro Medienart: Bezeichnung, Ersatz-Icon ohne Bild und Akzentfarbe des Bereichs

type KindStyle = {
  label: string
  icon: LucideIcon
  /** Tailwind-Klasse mit der Farbe des Bereichs (siehe index.css) */
  colorClass: string
}

export const KIND_STYLES: Record<MediaKind, KindStyle> = {
  movie: { label: 'Film', icon: Clapperboard, colorClass: 'text-area-movies' },
  series: { label: 'Serie', icon: Tv, colorClass: 'text-area-movies' },
  event: { label: 'Event', icon: Ticket, colorClass: 'text-area-events' },
  track: { label: 'Song', icon: Music, colorClass: 'text-area-music' },
  artist: { label: 'Künstler', icon: MicVocal, colorClass: 'text-area-music' },
  album: { label: 'Album', icon: Disc3, colorClass: 'text-area-music' },
}

/**
 * Adresse der Detailseite eines Treffers (siehe App.tsx), null wenn es keine gibt.
 * Detailseiten gibt es für Filme, Serien, Alben und Events; Songs und Künstler haben keine.
 */
export function detailPath(item: MediaSummary): string | null {
  const id = encodeURIComponent(item.id)
  switch (item.kind) {
    case 'movie':
      return `/filme/film/${id}`
    case 'series':
      return `/filme/serie/${id}`
    case 'album':
      return `/musik/album/${id}`
    case 'event':
      return `/events/${id}`
    default:
      return null
  }
}

/** Name der Datenquelle für Hinweise in der Oberfläche, z. B. «Musik (Spotify) nicht erreichbar» */
export const SOURCE_LABELS: Record<MediaSource, string> = {
  tmdb: 'Filme (TMDB)',
  ticketmaster: 'Events (Ticketmaster)',
  spotify: 'Musik (Spotify)',
}
