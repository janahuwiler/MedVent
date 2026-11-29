import { Calendar, ExternalLink, Heart, Info, MapPin, MicVocal, Sparkles } from 'lucide-react'
import { type ReactNode, useId, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import type { ArtistTour, SpotifyArtist, TourDate } from '../../../shared/media.ts'
import { ListHeader } from '../../components/ListHeader.tsx'
import { ErrorBanner, LoadingLine } from '../../components/StatusMessage.tsx'
import { queryString } from '../../api/apiGet.ts'
import { useApi } from '../../hooks/useApi.ts'
import { formatEventDate } from '../../utils/format.ts'
import { datesOf, type RadarArtist, radarArtists } from './radarArtists.ts'

// Register «Tour-Radar» im Bereich Events
// Links die automatisch erkannten Künstler (Spotify-Hörverhalten), rechts die übrigen Lieblingskünstler
// aus dem Bereich Musik – jeweils mit ihren kommenden Konzerten

type SpotifyMe = { connected: boolean; artists?: SpotifyArtist[]; error?: string }

/** Höchstens so viele Künstler fragt eine Spalte ab (Grenze des Endpunkts) */
const MAX_ARTISTS = 20

function tourPath(artists: RadarArtist[]): string | null {
  if (artists.length === 0) return null
  return `/api/tour-radar?${queryString(artists.map(({ artist }) => ['artist', artist.name]))}`
}

function DateRow({ date }: { date: TourDate }) {
  const place = [date.country ? `${date.city}, ${date.country}` : date.city, date.venue].filter(Boolean).join(' · ')
  return (
    <li className="flex flex-col gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:gap-4">
      <span className="flex shrink-0 items-center gap-1.5 sm:w-44">
        <Calendar size={12} aria-hidden="true" />
        {formatEventDate(date.date, date.time)}
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-1.5">
        <MapPin size={12} aria-hidden="true" className="shrink-0" />
        <span className="truncate" title={place}>
          {place}
        </span>
      </span>
      {date.url && (
        <a
          href={date.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex shrink-0 items-center gap-1 self-start rounded-md bg-primary/15 px-3 py-1.5 font-medium text-primary hover:bg-primary/25 sm:self-auto"
        >
          Tickets <ExternalLink size={11} aria-hidden="true" />
          <span className="sr-only">(öffnet Ticketmaster in neuem Tab)</span>
        </a>
      )}
    </li>
  )
}

type CardProps = {
  entry: RadarArtist
  /** undefined = wird geladen, null = nicht verfügbar */
  dates: TourDate[] | null | undefined
}

function ArtistTourCard({ entry, dates }: CardProps) {
  const [imageFailed, setImageFailed] = useState(false)
  const { artist, rank, favorite } = entry
  const note = (text: string) => (
    <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground italic">{text}</p>
  )

  return (
    <article className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-area-music/10">
          {artist.imageUrl && !imageFailed ? (
            <img
              src={artist.imageUrl}
              alt=""
              loading="lazy"
              onError={() => setImageFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <MicVocal size={18} aria-hidden="true" className="text-area-music" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold">{artist.name}</h3>
          <p className="text-xs text-muted-foreground">
            {rank ? `#${rank} in deinen Top-Künstlern auf Spotify` : 'Lieblingskünstler'}
          </p>
        </div>
        {favorite && <Heart size={14} aria-label="Lieblingskünstler" className="shrink-0 fill-current text-favorite" />}
      </div>

      {dates === undefined && note('Lade Tourdaten…')}
      {dates === null && note('Tourdaten zurzeit nicht verfügbar.')}
      {dates?.length === 0 && note('Aktuell keine Tourdaten bekannt.')}
      {dates && dates.length > 0 && (
        <ul>
          {dates.map((date) => (
            <DateRow key={date.id} date={date} />
          ))}
        </ul>
      )}
    </article>
  )
}

type ColumnProps = {
  title: string
  artists: RadarArtist[]
  /** Hinweis, wenn die Spalte leer ist */
  empty: ReactNode
}

/** Eine Spalte des Radars; lädt die Konzerte ihrer Künstler mit einer Anfrage */
function RadarColumn({ title, artists, empty }: ColumnProps) {
  const headingId = useId()
  const shown = artists.slice(0, MAX_ARTISTS)
  const tours = useApi<{ results: ArtistTour[] }>(tourPath(shown))
  const datesFor = (name: string) => {
    if (tours.status === 'success') return datesOf(tours.data.results, name)
    return tours.status === 'error' ? null : undefined
  }

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="mb-3 text-xs font-semibold tracking-widest text-muted-foreground uppercase">
        {title}
      </h2>
      {tours.status === 'error' && (
        <div className="mb-3">
          <ErrorBanner>{tours.error}</ErrorBanner>
        </div>
      )}
      {shown.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
          {empty}
        </div>
      ) : (
        <ul className="space-y-4">
          {shown.map((entry) => (
            <li key={entry.artist.id}>
              <ArtistTourCard entry={entry} dates={datesFor(entry.artist.name)} />
            </li>
          ))}
        </ul>
      )}
      {artists.length > MAX_ARTISTS && (
        <p className="mt-3 text-xs text-muted-foreground">
          Es werden die ersten {MAX_ARTISTS} von {artists.length} Künstlern angezeigt.
        </p>
      )}
    </section>
  )
}

export function TourRadarTab() {
  const [params] = useSearchParams()
  const favoritesState = useApi<{ results: SpotifyArtist[] }>('/api/artist-favorites')
  const me = useApi<SpotifyMe>('/api/spotify-me')

  const ready = favoritesState.status !== 'loading' && me.status !== 'loading'
  const connected = me.status === 'success' && me.data.connected
  const { detected, favorites } = radarArtists(
    connected ? (me.data.artists ?? []) : [],
    favoritesState.status === 'success' ? favoritesState.data.results : [],
  )

  const errors = [
    params.get('spotify') === 'fehler' && 'Die Verbindung mit Spotify hat nicht geklappt. Bitte nochmals versuchen.',
    me.status === 'success' && me.data.error,
    me.status === 'error' && `Spotify-Künstler konnten nicht geladen werden: ${me.error}`,
    favoritesState.status === 'error' && `Lieblingskünstler konnten nicht geladen werden: ${favoritesState.error}`,
  ].filter((message): message is string => Boolean(message))

  return (
    <>
      <ListHeader
        title="Tour-Radar"
        hint="Konzerte deiner meistgehörten Künstler auf Spotify und deiner Lieblingskünstler"
        icon={Sparkles}
        colorClass="text-area-music"
        boxClass="border-area-music/20 bg-area-music/10"
        count={ready ? detected.length + favorites.length : undefined}
        countLabel="Künstler erkannt"
      />

      <div className="mb-4 flex flex-col gap-3 rounded-xl border border-area-music/20 bg-area-music/5 px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center">
        <Info size={14} aria-hidden="true" className="hidden shrink-0 sm:block" />
        <p className="flex-1">
          {connected
            ? 'Mit Spotify verbunden: Deine Top-10-Künstler der letzten Wochen und Monate werden automatisch erkannt.'
            : 'Verbinde Spotify, damit auch die Künstler erkannt werden, die du am meisten hörst.'}{' '}
          Gezeigt werden nur Konzerte der Künstler selbst, keine Tribute-Bands.
        </p>
        {me.status !== 'loading' && (
          <a
            href={`/api/spotify-auth?action=${connected ? 'logout' : 'login'}`}
            className={`shrink-0 self-start rounded-md px-3 py-1.5 font-medium sm:self-auto ${
              connected
                ? 'text-muted-foreground hover:text-foreground hover:underline'
                : 'bg-area-music/20 text-area-music hover:bg-area-music/30'
            }`}
          >
            {connected ? 'Spotify trennen' : 'Mit Spotify verbinden'}
          </a>
        )}
      </div>

      {errors.map((message) => (
        <div key={message} className="mb-4">
          <ErrorBanner>{message}</ErrorBanner>
        </div>
      ))}

      {!ready && <LoadingLine>Lade Künstler…</LoadingLine>}

      {ready && (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <RadarColumn
            title="Automatisch erkannt"
            artists={detected}
            empty={connected ? 'Spotify liefert noch keine Top-Künstler.' : 'Verbinde Spotify, um deine meistgehörten Künstler zu sehen.'}
          />
          <RadarColumn
            title="Deine Lieblingskünstler"
            artists={favorites}
            empty={
              detected.some((d) => d.favorite) ? (
                'Alle Lieblingskünstler stehen bereits links.'
              ) : (
                <>
                  Noch keine Lieblingskünstler. Merke sie dir im Bereich{' '}
                  <Link to="/musik" className="text-primary hover:underline">
                    Musik
                  </Link>{' '}
                  mit dem Herz.
                </>
              )
            }
          />
        </div>
      )}
    </>
  )
}
