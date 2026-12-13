import { Calendar, ExternalLink, Heart, MapPin, MicVocal, MonitorPlay, Sparkles } from 'lucide-react'
import { type ReactNode, useId } from 'react'
import { Link } from 'react-router'
import { TOUR_COUNTRIES, type TourCountry, type TourDate } from '../../../shared/media.ts'
import { CoverImage } from '../../components/CoverImage.tsx'
import { ListHeader } from '../../components/ListHeader.tsx'
import { SpotifyConnection } from '../../components/SpotifyConnection.tsx'
import { ErrorBanner, LoadingLine } from '../../components/StatusMessage.tsx'
import { formatEventDate, formatTourPlace } from '../../utils/format.ts'
import { FilterSelect } from './EventFilterBar.tsx'
import { datesOf, type RadarArtist } from './radarArtists.ts'
import { MAX_ARTISTS, type RadarColumnData, useTourRadar } from './useTourRadar.ts'

// Register «Tour-Radar» im Bereich Events
// Links die automatisch erkannten Künstler (Spotify-Hörverhalten), rechts die übrigen Lieblingskünstler
// aus dem Bereich Musik – jeweils mit ihren kommenden Konzerten.
// Die Daten lädt die Events-Seite (useTourRadar.ts), damit der Zähler am Register immer stimmt.

function DateRow({ date }: { date: TourDate }) {
  const PlaceIcon = date.online ? MonitorPlay : MapPin
  return (
    <li className="flex flex-col gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:gap-4">
      <span className="flex shrink-0 items-center gap-1.5 sm:w-44">
        <Calendar size={12} aria-hidden="true" />
        {formatEventDate(date.date, date.time)}
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-1.5">
        <PlaceIcon size={12} aria-hidden="true" className="shrink-0" />
        <span className="truncate">
          {formatTourPlace(date)}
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
          <span className="sr-only">(öffnet in neuem Tab)</span>
        </a>
      )}
    </li>
  )
}

type CardProps = {
  entry: RadarArtist
  /** undefined = wird geladen, null = nicht verfügbar */
  dates: TourDate[] | null | undefined
  /** Hinweis ohne Konzerte, je nach gewähltem Land */
  noDates: string
}

function ArtistTourCard({ entry, dates, noDates }: CardProps) {
  const { artist, rank, favorite } = entry
  const note = (text: string) => (
    <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground italic">{text}</p>
  )

  return (
    <article className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center gap-3 px-4 py-3">
        <CoverImage
          src={artist.imageUrl}
          icon={MicVocal}
          iconSize={18}
          className="size-11 rounded-full bg-area-music/10"
          iconClassName="text-area-music"
        />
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
      {dates?.length === 0 && note(noDates)}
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
  column: RadarColumnData
  /** Hinweis, wenn die Spalte leer ist */
  empty: ReactNode
}

/** Eine Spalte des Radars mit den Konzerten ihrer Künstler */
function RadarColumn({ title, column: { artists, shown, tours }, empty }: ColumnProps) {
  const headingId = useId()
  const { country } = useTourRadar()
  const countryName = TOUR_COUNTRIES.find((c) => c.value === country)?.label
  const noDates = countryName ? `Keine Konzerte in ${countryName} bekannt.` : 'Aktuell keine Tourdaten bekannt.'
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
              <ArtistTourCard entry={entry} dates={datesFor(entry.artist.name)} noDates={noDates} />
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

const CONCERTS_ONLY = 'Gezeigt werden nur Konzerte der Künstler selbst, keine Tribute-Bands.'

export function TourRadarTab() {
  const { me, favoritesState, ready, connected, detected, favorites, country, setCountry } = useTourRadar()

  return (
    <>
      <ListHeader
        title="Tour-Radar"
        hint="Konzerte deiner meistgehörten Künstler auf Spotify und deiner Lieblingskünstler"
        icon={Sparkles}
        colorClass="text-area-music"
        boxClass="border-area-music/20 bg-area-music/10"
        count={ready ? detected.artists.length + favorites.artists.length : undefined}
        countLabel="Künstler erkannt"
      />

      <SpotifyConnection
        me={me}
        from="tour-radar"
        connectedText={`Mit Spotify verbunden: Deine Top-10-Künstler werden automatisch erkannt. ${CONCERTS_ONLY}`}
        disconnectedText={`Verbinde Spotify, damit auch die Künstler erkannt werden, die du am meisten hörst. ${CONCERTS_ONLY}`}
      />

      {favoritesState.status === 'error' && (
        <div className="mb-4">
          <ErrorBanner>Lieblingskünstler konnten nicht geladen werden: {favoritesState.error}</ErrorBanner>
        </div>
      )}

      <div className="mb-4">
        <FilterSelect
          label="Konzerte in welchem Land"
          allLabel="Alle Länder"
          value={country}
          options={TOUR_COUNTRIES}
          onChange={(value) => setCountry(value as TourCountry | '')}
        />
      </div>

      {!ready && <LoadingLine>Lade Künstler…</LoadingLine>}

      {ready && (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <RadarColumn
            title="Automatisch erkannt"
            column={detected}
            empty={connected ? 'Spotify liefert noch keine Top-Künstler.' : 'Verbinde Spotify, um deine meistgehörten Künstler zu sehen.'}
          />
          <RadarColumn
            title="Deine Lieblingskünstler"
            column={favorites}
            empty={
              detected.artists.some((d) => d.favorite) ? (
                'Alle Lieblingskünstler stehen bereits links.'
              ) : (
                <>
                  Noch keine Lieblingskünstler. Speichere sie im Bereich{' '}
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
