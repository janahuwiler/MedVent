import { CheckCheck, Clapperboard, ThumbsDown, ThumbsUp, Tv, Users, X } from 'lucide-react'
import type { Member } from '../../../shared/auth.ts'
import { type Movie, TMDB_POSTER_BASE, type Vote } from '../../../shared/media.ts'
import { CoverImage } from '../../components/CoverImage.tsx'
import { ListHeader } from '../../components/ListHeader.tsx'
import { EmptyState, LoadingLine } from '../../components/StatusMessage.tsx'
import { useApi } from '../../hooks/useApi.ts'
import { useSession } from '../../hooks/useSession.ts'
import { useTrackedMovies } from '../../hooks/useTrackedMovies.ts'

// Register «Watchlist» im Bereich Filme: gemeinsame Watchlist mit Abstimmung
//
// Alle sehen die Stimmen aller Mitglieder, abstimmen kann jedes Profil nur in seiner eigenen Spalte.
// «Alle dafür!» erscheint, sobald jedes Mitglied dafür gestimmt hat.

const VOTE_STYLE: Record<Vote, { icon: typeof ThumbsUp; label: string; active: string }> = {
  up: { icon: ThumbsUp, label: 'dafür', active: 'bg-emerald-500/20 text-emerald-400' },
  down: { icon: ThumbsDown, label: 'dagegen', active: 'bg-red-500/20 text-red-400' },
}

function VoteButton({ name, type, current, onVote }: { name: string; type: Vote; current: Vote | null; onVote?: (vote: Vote | null) => void }) {
  const { icon: Icon, label, active } = VOTE_STYLE[type]
  const pressed = current === type
  return (
    <button
      type="button"
      disabled={!onVote}
      aria-pressed={pressed}
      aria-label={`${name}: ${label}`}
      // nochmals klicken nimmt die Stimme zurück
      onClick={() => onVote?.(pressed ? null : type)}
      className={`rounded px-1.5 py-0.5 transition-colors ${pressed ? active : 'text-muted-foreground enabled:hover:text-foreground'}`}
    >
      <Icon size={12} aria-hidden="true" />
    </button>
  )
}

function WatchlistItem({ movie, members }: { movie: Movie; members: Member[] }) {
  const { member: me } = useSession()
  const { votesOf, vote, toggle } = useTrackedMovies()
  const votes = votesOf(movie)
  const ups = members.filter((m) => votes[m.id] === 'up').length
  const downs = members.filter((m) => votes[m.id] === 'down').length
  const allUp = members.length > 0 && ups === members.length
  const details = [movie.genre, movie.type === 'serie' ? 'Serie' : 'Film', movie.year !== '–' && movie.year].filter(Boolean)

  return (
    <article className={`overflow-hidden rounded-xl border bg-card ${allUp ? 'border-emerald-500/40' : 'border-border'}`}>
      <div className="flex items-center gap-3 px-4 py-3">
        <CoverImage
          src={movie.posterPath ? TMDB_POSTER_BASE + movie.posterPath : null}
          icon={movie.type === 'serie' ? Tv : Clapperboard}
          className="h-[60px] w-[44px] rounded-lg border border-area-movies/30 bg-area-movies/10"
          iconClassName="text-area-movies"
          iconSize={16}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h2 className="text-sm font-semibold">{movie.title}</h2>
            {allUp && (
              <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-400">
                <CheckCheck size={10} aria-hidden="true" /> Alle dafür!
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">{details.join(' · ')}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3 text-xs">
          <span className="flex items-center gap-1 text-emerald-400">
            {ups} <ThumbsUp size={12} aria-hidden="true" />
            <span className="sr-only">dafür</span>
          </span>
          <span className="flex items-center gap-1 text-red-400">
            {downs} <ThumbsDown size={12} aria-hidden="true" />
            <span className="sr-only">dagegen</span>
          </span>
          <button
            type="button"
            aria-label={`${movie.title} von der Watchlist entfernen`}
            onClick={() => void toggle(movie, 'watchlist')}
            className="-m-1 p-1 text-muted-foreground transition-colors hover:text-foreground"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      <ul aria-label={`Stimmen zu ${movie.title}`} className="flex border-t border-border">
        {members.map((m) => {
          const isMe = m.id === me.id
          const onVote = isMe ? (value: Vote | null) => void vote(movie, value) : undefined
          return (
            <li key={m.id} className="flex min-w-0 flex-1 flex-col items-center gap-1 border-r border-border py-2 last:border-r-0">
              <span className={`max-w-full truncate px-1 text-xs ${isMe ? 'font-medium text-foreground' : 'text-muted-foreground'}`}>
                {m.name}
              </span>
              <div className="flex gap-1">
                <VoteButton name={m.name} type="up" current={votes[m.id] ?? null} onVote={onVote} />
                <VoteButton name={m.name} type="down" current={votes[m.id] ?? null} onVote={onVote} />
              </div>
            </li>
          )
        })}
      </ul>
    </article>
  )
}

export function WatchlistTab() {
  const { member: me } = useSession()
  const { watchlist, error } = useTrackedMovies()
  const membersState = useApi<{ results: Member[] }>('/api/members')
  const loaded = membersState.status === 'success' ? membersState.data.results : []
  // das eigene Profil immer, auch wenn die Mitglieder nicht laden
  const members = loaded.some((m) => m.id === me.id) ? loaded : [me, ...loaded]

  return (
    <>
      <ListHeader
        title="Familien-Watchlist"
        hint="Jedes Mitglied kann abstimmen – grün = alle sind dafür"
        icon={Users}
        colorClass="text-area-movies"
        boxClass="border-area-movies/20 bg-area-movies/10"
        aside={
          <ul aria-label="Mitglieder" className="hidden shrink-0 flex-wrap justify-end gap-2 sm:flex">
            {members.map((m) => (
              <li key={m.id} className="rounded-full bg-area-movies/15 px-2 py-1 text-xs text-area-movies">
                {m.name}
              </li>
            ))}
          </ul>
        }
      />
      {!watchlist && !error && <LoadingLine>Lade Watchlist…</LoadingLine>}
      {watchlist && watchlist.length === 0 && (
        <EmptyState>Noch nichts auf der Watchlist. Klicke auf das Lesezeichen in der Suche.</EmptyState>
      )}
      {watchlist && watchlist.length > 0 && (
        <ul className="flex flex-col gap-3">
          {watchlist.map((movie) => (
            <li key={`${movie.type}-${movie.id}`}>
              <WatchlistItem movie={movie} members={members} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
