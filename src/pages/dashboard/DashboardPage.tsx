import {
  CalendarDays,
  CheckCheck,
  Clapperboard,
  Clock,
  Disc3,
  Flame,
  Heart,
  LayoutDashboard,
  MicVocal,
  Sparkles,
  ThumbsUp,
  Ticket,
  TrendingUp,
} from 'lucide-react'
import { type ReactNode, useState } from 'react'
import type { Member } from '../../../shared/auth.ts'
import {
  type Appointment,
  type ArtistTour,
  type Movie,
  type SpotifyAlbum,
  type SpotifyArtist,
  TMDB_POSTER_BASE,
  type TmEvent,
  type TourDate,
  type TrackedMovie,
} from '../../../shared/media.ts'
import { queryString } from '../../api/apiGet.ts'
import { CoverImage } from '../../components/CoverImage.tsx'
import { type ApiState, useApi } from '../../hooks/useApi.ts'
import { useMembers } from '../../hooks/useMembers.ts'
import { useSession } from '../../hooks/useSession.ts'
import { formatEventDate } from '../../utils/format.ts'
import { ActivityFeed } from './ActivityFeed.tsx'
import { FeatureCard, Panel, PanelNote, Row, StatCard } from './DashboardParts.tsx'

// Startseite: Stand aller Bereiche auf einen Blick
//
//   Kennzahlen         Top-Künstler · Tour-Radar · meine Events · Watchlist · Kinotermine (je ein Schnellzugriff)
//   Grosse Karten      beliebtester Titel der Watchlist · nächster Kinobesuch
//   Listen             Tour-Radar · Top-Künstler · nächste Events
//                      Filme im Trend · neue Releases
//   Letzte Aktivitäten gemeinsame Aktionen aller und die eigenen Favoriten
//
// Das Dashboard liest nur; jede Liste lädt für sich und zeigt bei einer Störung einen Hinweis,
// ohne die übrigen zu blockieren.

type SpotifyMe = { connected?: boolean; artists?: SpotifyArtist[] }

/** so viele Top-Künstler zeigt das Dashboard und fragt der Tour-Radar ab */
const TOP_ARTISTS = 5
/** so viele Einträge pro Liste */
const LIST_LENGTH = 4

const results = <T,>(state: ApiState<{ results: T[] }>) => (state.status === 'success' ? state.data.results : null)

/** Inhalt einer Liste: lädt, nicht verfügbar, leer oder die Einträge */
function ListBody<T>({ items, failed, empty, children }: { items: T[] | null; failed: boolean; empty: string; children: (item: T) => ReactNode }) {
  if (failed) return <PanelNote>Zurzeit nicht verfügbar.</PanelNote>
  if (!items) return <PanelNote>Lädt…</PanelNote>
  if (items.length === 0) return <PanelNote>{empty}</PanelNote>
  return <ul>{items.map(children)}</ul>
}

function NextVisit({ appointment, members }: { appointment: Appointment | null | undefined; members: Member[] }) {
  if (appointment === undefined) return <p className="text-sm text-muted-foreground">Lädt…</p>
  if (appointment === null) return <p className="text-sm text-muted-foreground">Kein Kinobesuch geplant</p>
  const names = appointment.memberIds.flatMap((id) => members.find((m) => m.id === id)?.name ?? [])
  return (
    <>
      <p className="truncate text-base font-bold">{appointment.movieTitle}</p>
      <p className="text-sm text-muted-foreground">{appointment.cinema}</p>
      <p className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <CalendarDays size={11} aria-hidden="true" /> {formatEventDate(appointment.date, null)}
        </span>
        <span className="flex items-center gap-1">
          <Clock size={11} aria-hidden="true" /> {appointment.time} Uhr
        </span>
      </p>
      <ul aria-label="Wer kommt mit" className="mt-2 flex flex-wrap gap-1">
        {names.map((name) => (
          <li key={name} className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-400">
            {name}
          </li>
        ))}
      </ul>
    </>
  )
}

type Ranked = { movie: Movie; ups: number; allUp: boolean }

function WatchlistTop({ top, memberCount }: { top: Ranked | null | undefined; memberCount: number }) {
  if (top === undefined) return <p className="text-sm text-muted-foreground">Lädt…</p>
  if (top === null) return <p className="text-sm text-muted-foreground">Noch keine Stimmen auf der Watchlist</p>
  const { movie, ups, allUp } = top
  return (
    <div className="flex gap-3">
      <CoverImage
        src={movie.posterPath ? TMDB_POSTER_BASE + movie.posterPath : null}
        icon={Clapperboard}
        className="h-[72px] w-[50px] rounded-lg border border-area-movies/30 bg-area-movies/10"
        iconClassName="text-area-movies"
        iconSize={16}
      />
      <div className="min-w-0">
        <p className="truncate text-base font-bold">{movie.title}</p>
        <p className="text-sm text-muted-foreground">{[movie.genre, movie.year !== '–' && movie.year].filter(Boolean).join(' · ')}</p>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          <span className="flex items-center gap-1 text-emerald-400">
            <ThumbsUp size={11} aria-hidden="true" /> {ups} von {memberCount} dafür
          </span>
          {allUp && (
            <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-medium text-emerald-400">
              <CheckCheck size={10} aria-hidden="true" /> Alle dafür!
            </span>
          )}
        </p>
      </div>
    </div>
  )
}

const RANK_COLORS = ['text-area-music', 'text-primary', 'text-area-events', 'text-amber-400', 'text-danger']

export function DashboardPage() {
  const { member } = useSession()
  const members = useMembers()
  // einmal beim Öffnen bestimmt
  const [today] = useState(() =>
    new Date().toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
  )
  // heute als JJJJ-MM-TT, zum Vergleich mit Eventdaten
  const [todayIso] = useState(() => new Date().toLocaleDateString('sv-SE'))

  // Filme: Watchlist mit Stimmen, Kinotermine, Trend
  const trackedState = useApi<{ results: TrackedMovie[] }>('/api/movies')
  const appointmentsState = useApi<{ results: Appointment[] }>('/api/appointments')
  const trendingState = useApi<{ results: Movie[] }>('/api/tmdb?list=trending')

  // Musik: eigene Top-Künstler und neue Releases
  const meState = useApi<SpotifyMe>('/api/spotify-me')
  const releasesState = useApi<{ results: SpotifyAlbum[] }>('/api/spotify?list=new-releases')

  // Events: eigene gemerkte Events, nächste Events in der Schweiz und Konzerte der Top-Künstler
  const myEventsState = useApi<{ results: TmEvent[] }>('/api/event-favorites')
  const eventsState = useApi<{ results: TmEvent[] }>('/api/ticketmaster')

  const me = meState.status === 'success' ? meState.data : null
  // null = nicht mit Spotify verbunden oder noch nicht geladen
  const topArtists = me?.connected ? (me.artists ?? []).slice(0, TOP_ARTISTS) : null
  const tourState = useApi<{ results: ArtistTour[] }>(
    topArtists && topArtists.length > 0 ? `/api/tour-radar?${queryString(topArtists.map((a) => ['artist', a.name]))}` : null,
  )

  // Watchlist: Stimmen zählen, der Titel mit den meisten Ja-Stimmen zuerst
  const watchlist = results(trackedState)?.filter((t) => t.isWatchlist) ?? null
  const ranked: Ranked[] | null =
    watchlist?.map(({ movie, votes }) => {
      const ups = members.filter((m) => votes[m.id] === 'up').length
      return { movie, ups, allUp: ups === members.length }
    }) ?? null
  const agreed = ranked?.filter((r) => r.allUp).length ?? 0
  const top = ranked ? (ranked.filter((r) => r.ups > 0).sort((a, b) => b.ups - a.ups)[0] ?? null) : undefined

  // Kinotermine kommen ab heute, der nächste zuerst
  const appointments = results(appointmentsState)
  const nextVisit = appointments ? (appointments[0] ?? null) : undefined

  // Tour-Radar: das nächste Konzert pro Top-Künstler
  const tours = results(tourState)
  const onTour: { artist: string; date: TourDate }[] =
    tours?.flatMap(({ artist, dates }) => (dates && dates.length > 0 ? [{ artist, date: dates[0] }] : [])) ?? []
  const tourLoading = topArtists !== null && topArtists.length > 0 && tourState.status === 'loading'

  // gemerkte Events, die noch kommen (nach Datum sortiert); ohne Datum zählen sie mit
  const myEvents = results(myEventsState)?.filter((e) => !e.date || e.date >= todayIso) ?? null
  const nextMyEvent = myEvents?.find((e) => e.date) ?? myEvents?.[0]

  const events = results(eventsState)
  const trending = results(trendingState)
  const releases = results(releasesState)
  const spotifyHint = meState.status === 'loading' ? 'Lädt…' : 'Spotify nicht verbunden'

  return (
    <>
      <div className="mb-6 border-b border-border pb-5">
        <div className="mb-1 flex items-center gap-3">
          <LayoutDashboard size={22} aria-hidden="true" className="text-area-dashboard" />
          <h1 className="text-2xl font-bold">Dashboard</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Hallo {member.name} 👋 · {today}
        </p>
      </div>

      <div className="flex flex-col gap-6">
        <section aria-label="Kennzahlen" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          <StatCard
            label="Top-Künstler"
            value={topArtists?.length ?? null}
            sub={topArtists?.[0] ? `${topArtists[0].name} führt aktuell` : topArtists ? 'Noch keine Daten' : spotifyHint}
            icon={MicVocal}
            tone="music"
            to="/events/tour-radar"
          />
          <StatCard
            label="Tour-Radar"
            value={tours ? onTour.length : null}
            sub={topArtists ? 'Top-Künstler mit Konzerten' : spotifyHint}
            icon={Sparkles}
            tone="dashboard"
            to="/events/tour-radar"
          />
          <StatCard
            label="Meine Events"
            value={myEvents?.length ?? null}
            sub={
              nextMyEvent
                ? `${nextMyEvent.title} · ${formatEventDate(nextMyEvent.date, null)}`
                : myEventsState.status === 'loading'
                  ? 'Lädt…'
                  : 'Keine Events gemerkt'
            }
            icon={Heart}
            tone="events"
            to="/events/favoriten"
          />
          <StatCard
            label="Watchlist"
            value={watchlist?.length ?? null}
            sub={`${agreed} davon: alle dafür`}
            icon={Clapperboard}
            tone="movies"
            to="/filme/watchlist"
          />
          <StatCard
            label="Kinotermine"
            value={appointments?.length ?? null}
            sub={nextVisit ? `${nextVisit.movieTitle} · ${formatEventDate(nextVisit.date, null)}` : 'Keine geplant'}
            icon={Ticket}
            tone="favorite"
            to="/filme/kino"
          />
        </section>

        <div className="grid gap-4 lg:grid-cols-2">
          <FeatureCard label="Watchlist-Favorit" icon={ThumbsUp} tone="movies" to="/filme/watchlist">
            <WatchlistTop top={top} memberCount={members.length} />
          </FeatureCard>
          <FeatureCard label="Nächster Kinobesuch" icon={Ticket} tone="events" to="/filme/kino">
            <NextVisit appointment={nextVisit} members={members} />
          </FeatureCard>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <Panel title="Tour-Radar" icon={Sparkles} tone="dashboard" to="/events/tour-radar">
            {topArtists === null ? (
              <PanelNote>{spotifyHint}</PanelNote>
            ) : (
              <ListBody
                items={tourLoading ? null : onTour.slice(0, LIST_LENGTH)}
                failed={tourState.status === 'error'}
                empty="Keine Konzerte deiner Top-Künstler bekannt."
              >
                {({ artist, date }) => (
                  <Row
                    key={date.id}
                    title={artist}
                    sub={[date.country ? `${date.city}, ${date.country}` : date.city, date.venue].filter(Boolean).join(' · ')}
                    aside={formatEventDate(date.date, null)}
                  />
                )}
              </ListBody>
            )}
          </Panel>

          <Panel title="Top-Künstler" icon={TrendingUp} tone="music" to="/events/tour-radar">
            {topArtists === null ? (
              <PanelNote>{spotifyHint}</PanelNote>
            ) : (
              <ListBody items={topArtists} failed={false} empty="Keine Top-Künstler gefunden.">
                {(artist) => {
                  const rank = topArtists.indexOf(artist)
                  return (
                    <Row
                      key={artist.id}
                      title={artist.name}
                      sub=""
                      lead={<span className={`w-5 shrink-0 text-xs font-bold ${RANK_COLORS[rank]}`}>#{rank + 1}</span>}
                    />
                  )
                }}
              </ListBody>
            )}
          </Panel>

          <Panel title="Nächste Events" icon={CalendarDays} tone="events" to="/events">
            <ListBody items={events?.slice(0, LIST_LENGTH) ?? null} failed={eventsState.status === 'error'} empty="Keine Events gefunden.">
              {(event) => (
                <Row
                  key={event.id}
                  title={event.title}
                  sub={[event.city, event.venue].filter(Boolean).join(' · ')}
                  aside={formatEventDate(event.date, null)}
                />
              )}
            </ListBody>
          </Panel>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Filme im Trend" icon={Flame} tone="movies" to="/filme">
            <ListBody items={trending?.slice(0, LIST_LENGTH) ?? null} failed={trendingState.status === 'error'} empty="Keine Filme gefunden.">
              {(movie) => (
                <Row
                  key={`${movie.type}-${movie.id}`}
                  title={movie.title}
                  sub={[movie.type === 'serie' ? 'Serie' : 'Film', movie.genre, movie.year !== '–' && movie.year].filter(Boolean).join(' · ')}
                  lead={
                    <CoverImage
                      src={movie.posterPath ? TMDB_POSTER_BASE + movie.posterPath : null}
                      icon={Clapperboard}
                      className="h-10 w-7 rounded border border-area-movies/30 bg-area-movies/10"
                      iconClassName="text-area-movies"
                      iconSize={12}
                    />
                  }
                  aside={movie.rating > 0 ? <span className="text-amber-400">★ {movie.rating.toFixed(1)}</span> : undefined}
                />
              )}
            </ListBody>
          </Panel>

          <Panel title="Neue Releases" icon={Disc3} tone="music" to="/musik">
            <ListBody items={releases?.slice(0, LIST_LENGTH) ?? null} failed={releasesState.status === 'error'} empty="Keine Releases gefunden.">
              {(album) => (
                <Row
                  key={album.id}
                  title={album.title}
                  sub={album.artist}
                  lead={
                    <CoverImage
                      src={album.imageUrl}
                      icon={Disc3}
                      className="size-10 rounded border border-area-music/30 bg-area-music/10"
                      iconClassName="text-area-music"
                      iconSize={12}
                    />
                  }
                  aside={album.releaseDate}
                />
              )}
            </ListBody>
          </Panel>
        </div>

        <ActivityFeed members={members} />
      </div>
    </>
  )
}
